import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { getAuthUser } from "@/lib/auth";
import { createDeal, DealError, listDeals } from "@/lib/deals";
import { CONFIRM_EMAIL, mailReady } from "@/lib/mail";
import { safeDealMode } from "@/lib/payments";

const createSchema = z.object({ listing_id: z.string().regex(/^[a-f0-9]{24}$/i) });

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (safeDealMode() === "off") return NextResponse.json({ enabled: false, buying: [], selling: [] });
    return NextResponse.json({ enabled: true, ...(await listDeals(user.userId)) });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimit(req, "deals:create", { limit: 20, windowMs: 60_000 });
    if (limited) return limited;
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!user.email_verified && mailReady()) return NextResponse.json({ error: CONFIRM_EMAIL }, { status: 403 });
    if (safeDealMode() === "off") return NextResponse.json({ error: "Safe Deal is not available yet" }, { status: 503 });
    const parsed = await parseJson(req, createSchema);
    if (parsed instanceof NextResponse) return parsed;
    return NextResponse.json({ id: await createDeal(parsed.listing_id, user.userId) }, { status: 201 });
  } catch (err) {
    if (err instanceof DealError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
