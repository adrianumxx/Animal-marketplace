import { hasStore } from "@/lib/db/store";
import { RateCounter } from "@/lib/models";

const MAX_LOCAL_KEYS = 10_000;
const SWEEP_MS = 600_000;
let sweptAt = 0;
const local = new Map<string, { count: number; resetAt: number }>();

function countHere(key: string, resetAt: number): number {
  if (local.size > MAX_LOCAL_KEYS) {
    const now = Date.now();
    for (const [old, entry] of local) if (entry.resetAt <= now) local.delete(old);
  }
  const count = (local.get(key)?.count ?? 0) + 1;
  local.set(key, { count, resetAt });
  return count;
}

/** Deletes the counters whose window is over. */
async function sweep(): Promise<void> {
  const now = Date.now();
  if (now - sweptAt < SWEEP_MS) return;
  sweptAt = now;
  await RateCounter.deleteMany({ expires_at: { $lte: new Date(now) } });
}

/** Counts in the database, so a restart does not reset the limits. If it fails, memory takes over. */
export async function countHit(key: string, resetAt: number): Promise<number> {
  if (!hasStore()) return countHere(key, resetAt);
  try {
    await sweep();
    const row = await RateCounter.findOneAndUpdate(
      { _id: key }, { $inc: { count: 1 }, $setOnInsert: { expires_at: new Date(resetAt) } }, { upsert: true, returnDocument: "after" }
    ).lean<{ count: number }>();
    return row?.count ?? countHere(key, resetAt);
  } catch (error) {
    console.error("rate limit falls back to memory", error);
    return countHere(key, resetAt);
  }
}
