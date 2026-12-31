import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { getAuthUser } from "@/lib/auth";
import { chargesMode } from "@/lib/payments";
import { featureListing, getOffers, PromotionError, renewVet } from "@/lib/promotions";

const schema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("feature"), listing_id: z.string().regex(/^[a-f0-9]{24}$/i), days: z.number().int() }),
  z.object({ kind: z.literal("vet") }),
]);

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json(await getOffers(user.userId));
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimit(req, "promotions:buy", { limit: 20, windowMs: 60_000 });
    if (limited) return limited;
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (chargesMode() === "off") return NextResponse.json({ error: "Online payments are not available yet" }, { status: 503 });
    const parsed = await parseJson(req, schema);
    if (parsed instanceof NextResponse) return parsed;
    const until = parsed.kind === "vet" ? await renewVet(user.userId) : await featureListing(user.userId, parsed.listing_id, parsed.days);
    return NextResponse.json({ until });
  } catch (err) {
    if (err instanceof PromotionError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
