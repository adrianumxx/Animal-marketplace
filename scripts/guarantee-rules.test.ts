import { test } from "node:test";
import assert from "node:assert/strict";
import { allowedActions, guaranteeUntil, HOLD_DAYS, holdUntil, isExpired, isOpen, isReserving, nextDealStatus, GUARANTEE_DAYS, type DealStatus } from "../src/lib/deal-rules.ts";

const NOW = new Date("2026-12-31T12:00:00Z");
const LATER = new Date("2027-01-20T12:00:00Z");
const PAST = new Date("2026-12-01T12:00:00Z");
const DAY_MS = 86_400_000;
const PROVIDER_LIMIT_DAYS = 90;
const at = (status: DealStatus, until: Date | null = null, guarantee = true) => ({ status, holdUntil: LATER, guarantee, guaranteeUntil: until });

test("with the guarantee, the handover starts 30 days on hold instead of paying the seller", () => {
  assert.equal(nextDealStatus(at("held"), "confirm", "buyer", NOW), "guarantee");
  assert.equal(nextDealStatus(at("held"), "handover", "owner", NOW), "guarantee");
  assert.equal(guaranteeUntil(NOW).toISOString(), "2027-01-30T12:00:00.000Z");
});

test("without the guarantee nothing changes", () => {
  assert.equal(nextDealStatus(at("held", null, false), "handover", "owner", NOW), "completed");
});

test("during the guarantee the buyer can report and the seller can only refund", () => {
  assert.deepEqual(allowedActions(at("guarantee", LATER), "buyer", NOW), ["report"]);
  assert.deepEqual(allowedActions(at("guarantee", LATER), "owner", NOW), ["refund"]);
  assert.deepEqual(allowedActions(at("guarantee", LATER), "admin", NOW), []);
});

test("after 30 days nobody can act and the deal can be completed", () => {
  assert.equal(isExpired(at("guarantee", PAST), NOW), true);
  for (const actor of ["buyer", "owner", "admin"] as const) assert.deepEqual(allowedActions(at("guarantee", PAST), actor, NOW), []);
});

test("a report made in time stays open after the 30 days", () => {
  assert.equal(isExpired(at("disputed", PAST), NOW), false);
  assert.deepEqual(allowedActions(at("disputed", PAST), "admin", NOW), ["refund", "release"]);
});

test("only the buyer can say the problem is solved, and the deal goes back where it was", () => {
  assert.equal(nextDealStatus(at("disputed", LATER), "settle", "buyer", NOW), "guarantee");
  assert.equal(nextDealStatus(at("disputed", PAST), "settle", "buyer", NOW), "completed");
  assert.equal(nextDealStatus(at("disputed"), "settle", "buyer", NOW), "held");
  assert.equal(nextDealStatus(at("disputed", LATER), "settle", "owner", NOW), null);
});

test("the listing stays blocked during the guarantee", () => {
  assert.equal(isOpen("guarantee") && isReserving("guarantee"), true);
});

test("visit time plus guarantee fits in what a payment provider can hold", () => {
  const visitDays = (holdUntil(NOW, true).getTime() - NOW.getTime()) / DAY_MS;
  assert.ok(visitDays < HOLD_DAYS && visitDays + GUARANTEE_DAYS < PROVIDER_LIMIT_DAYS);
});
