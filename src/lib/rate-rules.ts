import { createHash } from "node:crypto";

/** Fixed time windows: every server computes the same key, so they all count together. */
export function limitWindow(scope: string, visitor: string, windowMs: number, now: number): { key: string; resetAt: number } {
  const index = Math.floor(now / windowMs);
  // Hashed, because an IP address is personal data and only equality matters here.
  const who = createHash("sha256").update(`${scope}|${visitor}`).digest("hex");
  return { key: `${who}:${index}`, resetAt: (index + 1) * windowMs };
}
