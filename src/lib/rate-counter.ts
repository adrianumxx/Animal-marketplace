import { RateCounter } from "@/lib/models";
import { connectDB, hasMongoConfig } from "@/lib/mongodb";

const MAX_LOCAL_KEYS = 10_000;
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

/** Counts in the database, shared by all servers. If it fails, this server still keeps its own count. */
export async function countHit(key: string, resetAt: number): Promise<number> {
  if (!hasMongoConfig()) return countHere(key, resetAt);
  try {
    await connectDB();
    const row = await RateCounter.findOneAndUpdate(
      { _id: key }, { $inc: { count: 1 }, $setOnInsert: { expires_at: new Date(resetAt) } }, { upsert: true, returnDocument: "after" }
    ).lean<{ count: number }>();
    return row?.count ?? countHere(key, resetAt);
  } catch (error) {
    console.error("rate limit falls back to this server only", error);
    return countHere(key, resetAt);
  }
}
