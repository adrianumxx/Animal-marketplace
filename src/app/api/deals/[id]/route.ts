import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { getAuthUser } from "@/lib/auth";
import { DEAL_ACTIONS, REMEDIES } from "@/lib/deal-rules";
import { actOnDeal, DealError } from "@/lib/deals";
import { safeDealMode } from "@/lib/payments";

const MAX_NOTE = 2000;
const actionSchema = z.object({ action: z.enum(DEAL_ACTIONS), note: z.string().trim().max(MAX_NOTE).optional().default(""), remedy: z.enum(REMEDIES).nullable().optional().default(null) });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const limited = await rateLimit(req, "deals:act", { limit: 60, windowMs: 60_000 });
    if (limited) return limited;
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (safeDealMode() === "off") return NextResponse.json({ error: "Safe Deal is not available yet" }, { status: 503 });
    const { id } = await params;
    if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const parsed = await parseJson(req, actionSchema);
    if (parsed instanceof NextResponse) return parsed;
    return NextResponse.json({ status: await actOnDeal(id, parsed, user) });
  } catch (err) {
    if (err instanceof DealError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
