import assert from "node:assert/strict";
import { test } from "node:test";
import { extendFrom, featureOffer, FEATURE_OFFERS, isRunning, VET_SUBSCRIPTION } from "../src/lib/promotion-rules.ts";
import { needsApprovalNumber } from "../src/lib/selling-rules.ts";

const NOW = new Date("2026-12-31T12:00:00Z");
const DAY = 86_400_000;

test("a new promotion starts now", () => {
  assert.equal(extendFrom(null, 7, NOW).getTime(), NOW.getTime() + 7 * DAY);
});
test("renewing early adds days instead of losing them", () => {
  const until = new Date(NOW.getTime() + 3 * DAY);
  assert.equal(extendFrom(until, 7, NOW).getTime(), until.getTime() + 7 * DAY);
});
test("renewing after the end starts now", () => {
  assert.equal(extendFrom(new Date(NOW.getTime() - DAY), 7, NOW).getTime(), NOW.getTime() + 7 * DAY);
});
test("a promotion stops exactly at its end", () => {
  assert.equal(isRunning(NOW, NOW), false);
  assert.equal(isRunning(new Date(NOW.getTime() + 1), NOW), true);
  assert.equal(isRunning(null, NOW), false);
});
test("only published offers can be bought, so nobody picks a price", () => {
  assert.equal(featureOffer(FEATURE_OFFERS[0].days)?.price, FEATURE_OFFERS[0].price);
  assert.equal(featureOffer(365), null);
  assert.ok(VET_SUBSCRIPTION.price > 0);
});

const ad = { listingCountry: "BE", sellerCountry: "BE", species: "dogs", approvalNumber: null, privateAdsAllowed: false };
test("dogs and cats in Belgium need an approval number", () => {
  assert.equal(needsApprovalNumber(ad), true);
  assert.equal(needsApprovalNumber({ ...ad, species: "cats" }), true);
  assert.equal(needsApprovalNumber({ ...ad, approvalNumber: "HK12345678" }), false);
  assert.equal(needsApprovalNumber({ ...ad, approvalNumber: "   " }), true);
});
test("declaring another country on one side does not avoid the rule", () => {
  assert.equal(needsApprovalNumber({ ...ad, listingCountry: "NL" }), true);
  assert.equal(needsApprovalNumber({ ...ad, sellerCountry: "NL", listingCountry: "be" }), true);
  assert.equal(needsApprovalNumber({ ...ad, sellerCountry: "NL", listingCountry: "NL" }), false);
});
test("other animals are free, and recognition lifts the block", () => {
  assert.equal(needsApprovalNumber({ ...ad, species: "horses" }), false);
  assert.equal(needsApprovalNumber({ ...ad, privateAdsAllowed: true }), false);
});
