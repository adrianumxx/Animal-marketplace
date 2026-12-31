import { test } from "node:test";
import assert from "node:assert/strict";
import {
  escapeRegex, isAllowedImageUrl, matchesSavedSearch, mergeLocalized, nextListingStatus, parsePageSize, parsePositiveInt,
} from "../src/lib/listing-rules.ts";

const listing = {
  speciesSlug: "dogs", priceCents: 145000, type: "sale", city: "Brussels", country: "BE",
  ageWeeks: 10, pedigree: true, verified: true, text: "Golden Retriever puppy",
};

test("search text with regex characters is matched literally", () => {
  assert.doesNotThrow(() => new RegExp(escapeRegex("(")));
  assert.equal(new RegExp(escapeRegex("a.c")).test("abc"), false);
});

test("page size is never negative, zero or above the limit", () => {
  assert.equal(parsePageSize("-5"), 20);
  assert.equal(parsePageSize("0"), 20);
  assert.equal(parsePageSize("999"), 50);
  assert.equal(parsePositiveInt("abc"), 0);
});

test("only https images from configured hosts are accepted", () => {
  assert.equal(isAllowedImageUrl("https://images.unsplash.com/a.jpg"), true);
  assert.equal(isAllowedImageUrl("http://images.unsplash.com/a.jpg"), false);
  assert.equal(isAllowedImageUrl("https://images.unsplash.com.evil.test/a.jpg"), false);
  assert.equal(isAllowedImageUrl("javascript:alert(1)"), false);
  assert.equal(isAllowedImageUrl("/api/files/0123456789abcdef01234567"), true);
  assert.equal(isAllowedImageUrl("/api/files/../auth/me"), false);
});

test("editing one language keeps the others", () => {
  assert.deepEqual(mergeLocalized({ en: "Old", fr: "Vieux", nl: "Oud" }, { title_en: "New" }, "title"), { en: "New", fr: "Vieux", nl: "Oud" });
  assert.equal(mergeLocalized({ en: "Old" }, { price: 1 }, "title"), null);
});

test("owners cannot publish and content edits go back to review", () => {
  assert.equal(nextListingStatus("draft", "active", []), "pending_review");
  assert.equal(nextListingStatus("active", undefined, ["images"]), "pending_review");
  assert.equal(nextListingStatus("active", undefined, ["price"]), "active");
  assert.equal(nextListingStatus("active", "sold", []), "sold");
});

test("saved searches respect price, city, type and text", () => {
  assert.equal(matchesSavedSearch({}, listing), true);
  assert.equal(matchesSavedSearch({ max_price: "150000", location: "brussels", search: "golden" }, listing), true);
  assert.equal(matchesSavedSearch({ max_price: "100000" }, listing), false);
  assert.equal(matchesSavedSearch({ location: "Ghent" }, listing), false);
  assert.equal(matchesSavedSearch({ type: "adoption" }, listing), false);
  assert.equal(matchesSavedSearch({ search: "poodle" }, listing), false);
  assert.equal(matchesSavedSearch({ max_age: "8" }, listing), false);
});
