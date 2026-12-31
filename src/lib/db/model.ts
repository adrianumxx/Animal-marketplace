import { applyChange, toChange, type Change } from "./change.ts";
import { column, compile, fixedValues, type Filter } from "./filter.ts";
import { allCollections, count, load, Query, register, type Collection, type Options } from "./query.ts";
import type { Definition, Infer, Schema } from "./schema.ts";
import { DuplicateError, getStore, type SqlValue } from "./store.ts";

type Row = Record<string, unknown>;
export type Stored<D> = Infer<D> & { _id: string; created_at: Date; updated_at?: Date };
export type Doc<D> = Stored<D> & { save(): Promise<void>; toObject(): Stored<D> };
interface Updated { matchedCount: number; modifiedCount: number; upsertedCount: number }
interface UpdateOptions { upsert?: boolean; returnDocument?: "before" | "after" }

function write(sql: string, params: SqlValue[]): void {
  try {
    getStore().all(sql, params);
  } catch (error) {
    if (/UNIQUE constraint failed/i.test(String((error as Error).message))) throw new DuplicateError(error);
    throw error;
  }
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** One kind of document. Each call reads and writes in a single step, so two requests can never mix. */
export class Model<D extends Definition> implements Collection {
  readonly name: string;
  readonly table: string;
  readonly schema: Schema;

  constructor(name: string, schema: Schema<D>) {
    this.name = name;
    this.table = `c_${name.toLowerCase()}`;
    this.schema = schema as unknown as Schema;
    register(this);
  }

  private document(row: Row): Doc<D> {
    const before = structuredClone(row);
    const doc = { ...row };
    const methods = {
      save: async () => {
        const changed = Object.entries(doc).filter(([key, value]) => !same(value, before[key]));
        if (changed.length) await this.updateOne({ _id: row._id }, { $set: Object.fromEntries(changed) });
      },
      toObject: () => ({ ...doc }),
    };
    for (const [name, value] of Object.entries(methods)) Object.defineProperty(doc, name, { value, enumerable: false });
    return doc as Doc<D>;
  }

  private one(source: (options: Options) => Row[]): Query<Doc<D> | null, Stored<D>> {
    return new Query(this, source, ([row], lean) => (row ? (lean ? row : this.document(row)) : null));
  }

  find(filter: Filter = {}, options: Options = {}): Query<Stored<D>[], Stored<D>> {
    return new Query(this, (page) => load(this, filter, page), (rows) => rows, options);
  }

  findOne(filter: Filter = {}): Query<Doc<D> | null, Stored<D>> {
    return this.one((options) => load(this, filter, { ...options, limit: 1 }));
  }

  findById(id: unknown): Query<Doc<D> | null, Stored<D>> {
    return this.one(() => (id ? load(this, { _id: id }) : []));
  }

  async exists(filter: Filter): Promise<{ _id: string } | null> {
    const [row] = load(this, filter, { limit: 1 });
    return row ? { _id: String(row._id) } : null;
  }

  async countDocuments(filter: Filter = {}): Promise<number> {
    return count(this, filter);
  }

  private insert(input: Row): Row {
    const row = this.schema.build(input);
    write(`INSERT INTO ${this.table} (id, doc) VALUES (?, ?)`, [String(row._id), JSON.stringify(row)]);
    return row;
  }

  async create(input: Row): Promise<Doc<D>> {
    return this.document(this.insert(input));
  }

  private replace(before: Row, input: Change, filter: Filter): Row {
    const after = applyChange(this.schema, before, input, filter);
    if (same(before, after)) return before;
    const row = this.schema.timestamps.updated ? { ...after, updated_at: new Date() } : after;
    write(`UPDATE ${this.table} SET doc = ? WHERE id = ?`, [JSON.stringify(row), String(before._id)]);
    return row;
  }

  private update(filter: Filter, input: Change | Row, options: UpdateOptions, limit?: number): { before: Row | null; after: Row }[] {
    const change = toChange(input);
    return getStore().transaction(() => {
      const rows = load(this, filter, { limit });
      if (!rows.length && options.upsert) {
        const fresh = applyChange(this.schema, this.schema.build({ ...fixedValues(filter), ...change.$setOnInsert, ...change.$set }), { $inc: change.$inc, $push: change.$push }, filter);
        return [{ before: null, after: this.insert(fresh) }];
      }
      return rows.map((before) => ({ before, after: this.replace(before, change, filter) }));
    });
  }

  private summary(done: { before: Row | null; after: Row }[]): Updated {
    const matched = done.filter(({ before }) => before !== null);
    return { matchedCount: matched.length, modifiedCount: matched.filter(({ before, after }) => before !== after).length, upsertedCount: done.length - matched.length };
  }

  async updateOne(filter: Filter, change: Change | Row, options: UpdateOptions = {}): Promise<Updated> {
    return this.summary(this.update(filter, change, options, 1));
  }

  async updateMany(filter: Filter, change: Change | Row): Promise<Updated> {
    return this.summary(this.update(filter, change, {}));
  }

  findOneAndUpdate(filter: Filter, change: Change | Row, options: UpdateOptions = {}): Query<Doc<D> | null, Stored<D>> {
    return this.one(() => this.update(filter, change, options, 1).flatMap(({ before, after }) => (options.returnDocument === "after" ? [after] : before ? [before] : [])));
  }

  findByIdAndUpdate(id: unknown, change: Change | Row, options: UpdateOptions = {}): Query<Doc<D> | null, Stored<D>> {
    return this.findOneAndUpdate({ _id: id }, change, options);
  }

  private remove(filter: Filter, limit?: number): { deletedCount: number } {
    const ids = load(this, filter, { limit }).map((row) => String(row._id));
    if (ids.length) write(`DELETE FROM ${this.table} WHERE id IN (SELECT value FROM json_each(?))`, [JSON.stringify(ids)]);
    return { deletedCount: ids.length };
  }

  async deleteOne(filter: Filter): Promise<{ deletedCount: number }> {
    return this.remove(filter, 1);
  }

  async deleteMany(filter: Filter): Promise<{ deletedCount: number }> {
    return this.remove(filter);
  }
}

/** Conditions of an index have to be written out: SQLite does not accept parameters there. */
function indexCondition(schema: Schema, where: Filter): string {
  const { sql, params } = compile(schema, where);
  const [first, ...rest] = sql.split("?");
  return rest.reduce((text, part, i) => {
    const value = params[i];
    return text + (value === null ? "NULL" : typeof value === "number" ? String(value) : `'${value.replaceAll("'", "''")}'`) + part;
  }, first);
}

/** Creates what is missing. Running it again changes nothing. */
export function createTables(): void {
  for (const { table, schema } of allCollections()) {
    write(`CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY, doc TEXT NOT NULL)`, []);
    for (const { fields, name, unique, where } of schema.indexes) {
      const filter = Object.keys(where).length ? ` WHERE ${indexCondition(schema, where)}` : "";
      write(`CREATE ${unique ? "UNIQUE " : ""}INDEX IF NOT EXISTS ${table}_${name} ON ${table} (${fields.map(column).join(", ")})${filter}`, []);
    }
  }
}
