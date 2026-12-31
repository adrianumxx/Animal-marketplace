import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { readAdminClaim } from "@/lib/jwt";
import { User } from "@/lib/models";

const schema = z.object({ token: z.string().max(2000) });
const WINDOW_MS = 60_000;
const MAX_TRIES = 5;

/** Makes an existing account an admin. Only `npm run admin` can sign the request, with the secret of this site. */
export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimit(req, "admin-claim", { limit: MAX_TRIES, windowMs: WINDOW_MS });
    if (limited) return limited;
    const parsed = await parseJson(req, schema);
    if (parsed instanceof NextResponse) return parsed;
    const email = readAdminClaim(parsed.token);
    if (!email) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const done = await User.updateOne({ email }, { $set: { role: "admin" } });
    if (!done.matchedCount) return NextResponse.json({ error: "Sign up on the site with this email first" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
