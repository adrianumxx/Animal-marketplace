import { test } from "node:test";
import assert from "node:assert/strict";
import { allowedActions, dealAmounts, holdUntil, isExpired, isLocalDatabase, isOpen, isReserving, nextDealStatus, respondBy, type DealStatus } from "../src/lib/deal-rules.ts";

const NOW = new Date("2026-12-31T12:00:00Z");
const LATER = new Date("2027-02-01T12:00:00Z");
const PAST = new Date("2026-12-01T12:00:00Z");
const at = (status: DealStatus, until: Date | null = LATER) => ({ status, holdUntil: until });

test("the normal path goes from request to completed", () => {
  assert.equal(nextDealStatus(at("requested"), "accept", "owner", NOW), "accepted");
  assert.equal(nextDealStatus(at("accepted"), "pay", "buyer", NOW), "held");
  assert.equal(nextDealStatus(at("held"), "confirm", "buyer", NOW), "completed");
});

test("the owner can never release the money to themselves", () => {
  for (const status of ["requested", "accepted", "held", "disputed"] as const) {
    assert.equal(nextDealStatus(at(status), "confirm", "owner", NOW), null);
    assert.equal(nextDealStatus(at(status), "release", "owner", NOW), null);
  }
});

test("nobody pays before the owner accepts, and finished deals never change", () => {
  assert.equal(nextDealStatus(at("requested"), "pay", "buyer", NOW), null);
  for (const status of ["completed", "refunded", "declined", "cancelled"] as const) {
    for (const actor of ["buyer", "owner", "admin"] as const) assert.deepEqual(allowedActions(at(status), actor, NOW), []);
  }
});

test("admins decide only on a reported problem or after the deadline", () => {
  assert.deepEqual(allowedActions(at("held"), "admin", NOW), []);
  assert.deepEqual(allowedActions(at("held", PAST), "admin", NOW), ["refund", "release"]);
  assert.deepEqual(allowedActions(at("disputed"), "admin", NOW), ["refund", "release"]);
});

test("the buyer cannot take the money back alone, the owner can give it back", () => {
  assert.equal(nextDealStatus(at("held"), "refund", "buyer", NOW), null);
  assert.equal(nextDealStatus(at("held"), "refund", "owner", NOW), "refunded");
});

test("only accepted deals reserve the animal", () => {
  assert.equal(isReserving("requested"), false);
  assert.equal(isReserving("accepted"), true);
  assert.equal(isOpen("requested"), true);
  assert.equal(isOpen("refunded"), false);
});

test("the deposit is 20% and the 6% commission comes out of it", () => {
  assert.deepEqual(dealAmounts("sale", 125_000), { deposit: 25_000, commission: 7_500, payout: 17_500 });
  assert.deepEqual(dealAmounts("sale", 145_000), { deposit: 29_000, commission: 8_700, payout: 20_300 });
});

test("the deposit never exceeds the price, nor the commission the deposit", () => {
  assert.deepEqual(dealAmounts("sale", 50), { deposit: 50, commission: 3, payout: 47 });
  for (const price of [1, 99, 100, 333, 9_999]) {
    const { deposit, commission, payout } = dealAmounts("sale", price);
    assert.ok(deposit <= price && commission <= deposit && payout >= 0);
  }
});

test("an adoption costs a fixed fee that goes to PawTrust", () => {
  assert.deepEqual(dealAmounts("adoption", 0), { deposit: 1_000, commission: 1_000, payout: 0 });
});

test("the money is held for 60 days", () => {
  assert.equal(holdUntil(NOW).toISOString(), "2027-03-01T12:00:00.000Z");
});

test("simulated payments run only on a local database", () => {
  assert.equal(isLocalDatabase("mongodb://127.0.0.1:27217/"), true);
  assert.equal(isLocalDatabase("mongodb://localhost/pawtrust"), true);
  assert.equal(isLocalDatabase("mongodb+srv://u:p@c.mongodb.net/pawtrust_test"), false);
  assert.equal(isLocalDatabase("mongodb://localhost:p@c.mongodb.net/pawtrust"), false);
  assert.equal(isLocalDatabase("mongodb://127.0.0.1,db.example.com/pawtrust"), false);
  assert.equal(isLocalDatabase(undefined), false);
});

test("only the owner uses the handover code, and only while the payment is on hold", () => {
  assert.equal(nextDealStatus(at("held"), "handover", "owner", NOW), "completed");
  assert.equal(nextDealStatus(at("held"), "handover", "buyer", NOW), null);
  assert.equal(nextDealStatus(at("disputed"), "handover", "owner", NOW), null);
});

test("the owner can answer a reported problem without closing it", () => {
  assert.equal(nextDealStatus(at("disputed"), "reply", "owner", NOW), "disputed");
  assert.equal(nextDealStatus(at("held"), "reply", "owner", NOW), null);
});

test("requests and unpaid reservations expire, payments on hold never do", () => {
  const late = (status: DealStatus) => ({ status, holdUntil: null, respondBy: PAST });
  assert.deepEqual(allowedActions(late("requested"), "owner", NOW), []);
  assert.deepEqual(allowedActions(late("accepted"), "buyer", NOW), []);
  assert.equal(isExpired(late("held"), NOW), false);
  assert.equal(respondBy("requested", NOW)?.toISOString(), "2027-01-03T12:00:00.000Z");
  assert.equal(respondBy("accepted", NOW)?.toISOString(), "2027-01-02T12:00:00.000Z");
  assert.equal(respondBy("held", NOW), null);
});
