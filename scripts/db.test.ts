import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, test } from "node:test";
import { compile, matches, type Filter } from "../src/lib/db/filter.ts";
import { createTables, Model } from "../src/lib/db/model.ts";
import { Schema } from "../src/lib/db/schema.ts";
import { openStore, type SqlValue } from "../src/lib/db/store.ts";

const { ObjectId, Mixed } = Schema.Types;
const Owner = new Model("Owner", new Schema({ email: { type: String, required: true, unique: true, lowercase: true, trim: true }, secret: { type: String, select: false }, city: { type: String, default: null } }));
const petSchema = new Schema({
  owner_id: { type: ObjectId, ref: "Owner", default: null }, title: { en: { type: String, default: "" }, fr: { type: String, default: "" } },
  price: { type: Number, required: true, min: 0 }, status: { type: String, enum: ["draft", "active"], default: "draft" },
  featured: { type: Boolean, default: false }, until: { type: Date, default: null }, tags: { type: [String], default: [] }, documents: { type: [Mixed], default: [] },
}, { updated: true }).index(["owner_id"], { name: "one_featured", unique: true, where: { featured: true } });
const Pet = new Model("Pet", petSchema);

function memoryStore() {
  const db = new DatabaseSync(":memory:");
  return {
    all: (sql: string, params: SqlValue[]) => db.prepare(sql).all(...params) as Record<string, unknown>[],
    transaction<T>(work: () => T): T {
      db.exec("BEGIN");
      try { const result = work(); db.exec("COMMIT"); return result; } catch (error) { db.exec("ROLLBACK"); throw error; }
    },
  };
}
beforeEach(() => { openStore(memoryStore()); createTables(); createTables(); });

test("fills defaults, cleans values and drops unknown fields", async () => {
  const owner = await Owner.create({ email: "  Ann@Example.com ", role: "admin" });
  assert.equal(owner.email, "ann@example.com");
  assert.equal(owner.city, null);
  assert.equal("role" in owner, false);
  assert.match(owner._id, /^[a-f0-9]{24}$/);
  assert.ok((await Owner.findById(owner._id))?.created_at instanceof Date);
});

test("refuses missing, unknown and out of range values", async () => {
  await assert.rejects(Pet.create({}), /price is required/);
  await assert.rejects(Pet.create({ price: 1, status: "sold" }), /status/);
  await assert.rejects(Pet.create({ price: -1 }), /range/);
});

test("reports duplicates with code 11000, also for conditional unique rules", async () => {
  await Owner.create({ email: "a@b.c" });
  await assert.rejects(Owner.create({ email: "A@b.c" }), { code: 11000 });
  const { _id } = await Owner.create({ email: "x@y.z" });
  await Pet.create({ price: 1, owner_id: _id });
  await Pet.create({ price: 1, owner_id: _id, featured: true });
  await assert.rejects(Pet.updateMany({ owner_id: _id }, { $set: { featured: true, price: 9 } }), { code: 11000 });
  assert.equal(await Pet.countDocuments({ price: 9 }), 0);
});

test("hides secrets unless asked, and saving does not erase them", async () => {
  const { _id } = await Owner.create({ email: "a@b.c", secret: "s" });
  const owner = await Owner.findById(_id);
  assert.ok(owner);
  assert.equal(owner.secret, undefined);
  owner.city = "Gent";
  await owner.save();
  const full = await Owner.findOne({ _id }).select("+secret").lean();
  assert.deepEqual([full?.secret, full?.city], ["s", "Gent"]);
  assert.deepEqual(Object.keys((await Owner.findOne({ _id }).select("city").lean()) ?? {}).sort(), ["_id", "city"]);
});

test("SQL and code agree on every kind of search", async () => {
  const past = new Date("2026-01-01");
  await Pet.create({ price: 1, status: "active", featured: true, until: past, title: { en: "Café dog" }, tags: ["a"] });
  await Pet.create({ price: 2, status: "active", until: new Date("2027-01-01") });
  await Pet.create({ price: 3, title: { en: "Cat" } });
  const cases: [Filter, number[]][] = [
    [{}, [1, 2, 3]], [{ status: "active" }, [1, 2]], [{ until: null }, [3]], [{ until: { $ne: null } }, [1, 2]], [{ featured: true }, [1]], [{ featured: { $ne: true } }, [2, 3]],
    [{ price: { $gte: 2, $lte: 2 } }, [2]], [{ price: { $in: [1, 3] } }, [1, 3]], [{ price: { $nin: [1] } }, [2, 3]], [{ until: { $in: [null, past] } }, [1, 3]], [{ until: { $nin: [null] } }, [1, 2]],
    [{ until: { $not: { $gt: past } } }, [1, 3]], [{ until: { $lte: past } }, [1]], [{ $or: [{ price: 1 }, { price: 3, status: "draft" }] }, [1, 3]], [{ $and: [{ price: { $gt: 1 } }, { price: { $lt: 3 } }] }, [2]],
    [{ "title.en": /CAFÉ/i }, [1]], [{ $or: [{ "title.en": /cat/i }, { price: 2 }] }, [2, 3]], [{ tags: "a" }, [1]], [{ price: { $in: [] } }, []], [{ $or: [] }, []], [{ _id: null }, []],
  ];
  const everything = await Pet.find();
  for (const [filter, expected] of cases) {
    const label = JSON.stringify(filter);
    assert.deepEqual((await Pet.find(filter).sort({ price: 1 })).map((pet) => pet.price), expected, label);
    assert.deepEqual(everything.filter((pet) => matches(Pet.schema, pet, filter)).map((pet) => pet.price), expected, `code ${label}`);
    assert.equal(await Pet.countDocuments(filter), expected.length, label);
  }
  assert.equal(compile(Pet.schema, { status: "active", price: { $in: [1] } }).exact, true);
  await assert.rejects(async () => Pet.find({ price: { $where: "1" } }), /Unsupported/);
  await assert.rejects(async () => Pet.find().sort({ "x') --": 1 }), /Unexpected field/);
});

test("sorts and pages the same way with and without a text search", async () => {
  for (const price of [3, 1, 2, 5, 4]) await Pet.create({ price, title: { en: "dog" } });
  for (const filter of [{}, { "title.en": /dog/ }]) {
    assert.deepEqual((await Pet.find(filter).sort({ featured: -1, price: -1 }).skip(1).limit(2)).map((pet) => pet.price), [4, 3]);
  }
});

test("finds more ids at once than SQL allows parameters", async () => {
  const pets = await Promise.all(Array.from({ length: 150 }, (_, price) => Pet.create({ price })));
  assert.equal((await Pet.find({ _id: { $in: pets.map((pet) => pet._id) } })).length, 150);
});

test("changes nested values, lists and counters", async () => {
  const { _id } = await Pet.create({ price: 1, documents: [{ id: "a", ok: false }, { id: "b", ok: false }] });
  const result = await Pet.updateOne({ _id, "documents.id": "b" }, { $set: { "documents.$.ok": true, "title.fr": "Chien", hacked: 1 }, $inc: { price: 2 }, $push: { tags: "new" }, $unset: { until: "" } });
  assert.deepEqual(result, { matchedCount: 1, modifiedCount: 1, upsertedCount: 0 });
  const pet = await Pet.findById(_id).lean();
  assert.deepEqual(pet?.documents, [{ id: "a", ok: false }, { id: "b", ok: true }]);
  assert.deepEqual([pet?.title, pet?.price, pet?.tags, pet && "until" in pet, pet && "hacked" in pet], [{ en: "", fr: "Chien" }, 3, ["new"], false, false]);
  assert.equal((await Pet.updateOne({ _id }, { $set: { price: 3 } })).modifiedCount, 0);
});

test("creates on demand and counts from the first time", async () => {
  const email = "n@n.n";
  const add = () => Owner.updateOne({ email }, { $setOnInsert: { email, city: "Gent" } }, { upsert: true });
  assert.equal((await add()).upsertedCount, 1);
  assert.equal((await add()).upsertedCount, 0);
  const Counter = new Model("Counter", new Schema({ _id: { type: String, required: true }, count: { type: Number, default: 0 } }, { created: false }));
  createTables();
  const hit = () => Counter.findOneAndUpdate({ _id: "Key" }, { $inc: { count: 1 } }, { upsert: true, returnDocument: "after" }).lean();
  const counts = await Promise.all([hit(), hit(), hit()]);
  assert.deepEqual(counts.map((row) => row?.count), [1, 2, 3]);
});

test("only the first of two simultaneous changes wins", async () => {
  const { _id } = await Pet.create({ price: 1 });
  const go = () => Pet.updateOne({ _id, status: "draft" }, { $set: { status: "active" } });
  assert.deepEqual((await Promise.all([go(), go()])).map((result) => result.modifiedCount), [1, 0]);
});

test("follows references, and gives null when the other document is gone", async () => {
  const owner = await Owner.create({ email: "a@b.c", secret: "s", city: "Gent" });
  await Pet.create({ price: 1, owner_id: owner });
  await Pet.create({ price: 2 });
  const [first, second] = await Pet.find().sort({ price: 1 }).populate({ path: "owner_id", select: "city" }).lean<Record<string, unknown>[]>();
  assert.deepEqual(first.owner_id, { _id: owner._id, city: "Gent" });
  assert.equal(second.owner_id, null);
  assert.deepEqual(await Pet.find().distinct("owner_id"), [owner._id]);
  assert.equal((await Owner.deleteMany({ city: "Gent" })).deletedCount, 1);
  const [orphan] = await Pet.find({ price: 1 }).populate({ path: "owner_id" }).lean<Record<string, unknown>[]>();
  assert.equal(orphan.owner_id, null);
});
