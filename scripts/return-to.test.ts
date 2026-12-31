import { test } from "node:test";
import assert from "node:assert/strict";
import { homeForCapabilities, loginPath, safeReturnPath } from "../src/lib/return-to.ts";

test("keeps internal paths", () => {
  assert.equal(safeReturnPath("/en/listings/1?x=2", "en"), "/en/listings/1?x=2");
  assert.equal(loginPath("en", "/en/messages"), "/en/login?next=%2Fen%2Fmessages");
});

test("rejects other sites and login loops", () => {
  for (const value of ["https://evil.test", "//evil.test", "/\\evil.test", "/en//evil.test", "/enx", "/en/login", "/en/register?a=1", null]) {
    assert.equal(safeReturnPath(value, "en"), null, String(value));
  }
});

test("sends each profile to its own dashboard", () => {
  assert.equal(homeForCapabilities("fr", ["seller"]), "/fr/dashboard");
  assert.equal(homeForCapabilities("fr", ["shelter"]), "/fr/dashboard/shelter");
  assert.equal(homeForCapabilities("fr"), "/fr");
});
