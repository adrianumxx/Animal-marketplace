import assert from "node:assert/strict";
import { test } from "node:test";
import { fileKind, fileUrl, isFileUrl, splitBytes } from "../src/lib/file-rules.ts";

const bytes = (text: string) => Uint8Array.from(text, (letter) => letter.charCodeAt(0));

test("recognises files by their content", () => {
  assert.equal(fileKind(bytes("\xff\xd8\xff\xe0")), "image/jpeg");
  assert.equal(fileKind(bytes("\x89PNG\r\n\x1a\n...")), "image/png");
  assert.equal(fileKind(bytes("RIFF1234WEBPVP8 ")), "image/webp");
  assert.equal(fileKind(bytes("\0\0\0 ftypavif")), "image/avif");
  assert.equal(fileKind(bytes("%PDF-1.7")), "application/pdf");
});

test("refuses web pages, drawings with scripts and empty files", () => {
  for (const text of ["<html>", "<svg onload=alert(1)>", "GIF89a", "RIFF1234WAVE", ""]) assert.equal(fileKind(bytes(text)), null);
});

test("splits a file and loses nothing", () => {
  const parts = splitBytes(bytes("abcdefg"), 3);
  assert.deepEqual(parts.map((part) => part.length), [3, 3, 1]);
  assert.equal(parts.map((part) => String.fromCharCode(...part)).join(""), "abcdefg");
});

test("only accepts its own file addresses", () => {
  assert.equal(isFileUrl(fileUrl("0123456789abcdef01234567")), true);
  assert.equal(isFileUrl("/api/files/x"), false);
  assert.equal(isFileUrl("https://evil.test/api/files/0123456789abcdef01234567"), false);
});
