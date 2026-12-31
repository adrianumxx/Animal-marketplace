import assert from "node:assert/strict";
import test from "node:test";
import { averageRating, dealAllowsReview, openTargets, reviewStatus, targetKey } from "../src/lib/review-rules.ts";

test("a proven purchase, adoption or visit is published at once", () => {
  for (const key of ["seller_id", "shelter_id", "vet_id", "client_id"] as const) assert.equal(reviewStatus(key, true), "published");
});

test("only vets can be reviewed without proof, and an admin decides first", () => {
  assert.equal(reviewStatus("vet_id", false), "pending");
  for (const key of ["seller_id", "shelter_id", "client_id"] as const) assert.equal(reviewStatus(key, false), null);
});

test("a deal opens reviews when completed, or when refunded after a reported problem", () => {
  assert.equal(dealAllowsReview({ status: "completed", problem: null }), true);
  assert.equal(dealAllowsReview({ status: "refunded", problem: "Wrong chip" }), true);
  assert.equal(dealAllowsReview({ status: "refunded", problem: null }), false);
  for (const status of ["requested", "accepted", "held", "disputed", "cancelled"]) assert.equal(dealAllowsReview({ status, problem: "x" }), false);
});

test("the average is rounded to two decimals and empty is zero", () => {
  assert.deepEqual(averageRating([5, 4, 4]), { rating: 4.33, review_count: 3 });
  assert.deepEqual(averageRating([]), { rating: 0, review_count: 0 });
});

test("the same person is proposed once, and never after a review", () => {
  const a = { target: { seller_id: "1" } }, again = { target: { seller_id: "1" } }, b = { target: { vet_id: "1" } };
  assert.deepEqual(openTargets([a, again, b], new Set()), [a, b]);
  assert.deepEqual(openTargets([a, b], new Set([targetKey({ seller_id: "1" })])), [b]);
});
