import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { requireAuth } from "@/lib/auth";
import { CONFIRM_EMAIL } from "@/lib/mail";
import { connectDB } from "@/lib/mongodb";
import { TARGET_KEYS, type ReviewTarget } from "@/lib/review-rules";
import { createReview, ReviewError, reviewsFor } from "@/lib/reviews";

const profileId = z.string().regex(/^[a-f0-9]{24}$/i);
const reviewSchema = z.object({
  seller_id: profileId.optional(), shelter_id: profileId.optional(), vet_id: profileId.optional(), client_id: profileId.optional(),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().default(""),
  body: z.string().trim().max(3000).optional().default(""),
}).refine((value) => TARGET_KEYS.filter((key) => value[key]).length === 1, "Choose one person to review");

export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimit(req, "reviews:create", { limit: 6, windowMs: 60_000 });
    if (limited) return limited;
    const user = await requireAuth(req);
    const parsed = await parseJson(req, reviewSchema);
    if (parsed instanceof NextResponse) return parsed;

    await connectDB();
    if (!user.email_verified) return NextResponse.json({ error: CONFIRM_EMAIL }, { status: 403 });
    const target = Object.fromEntries(TARGET_KEYS.filter((key) => parsed[key]).map((key) => [key, parsed[key]])) as ReviewTarget;
    const status = await createReview(user, target, parsed);
    return NextResponse.json({ status }, { status: 201 });
  } catch (error) {
    if (error instanceof ReviewError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    console.error(error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/** Public reviews of a business. Reviews about clients are never public. */
export async function GET(req: NextRequest) {
  try {
    const key = (["seller_id", "shelter_id", "vet_id"] as const).find((name) => req.nextUrl.searchParams.has(name));
    const id = key && req.nextUrl.searchParams.get(key);
    if (!key || !id || !profileId.safeParse(id).success) return NextResponse.json({ error: "seller_id, shelter_id or vet_id required" }, { status: 400 });
    await connectDB();
    return NextResponse.json({ reviews: await reviewsFor({ [key]: id }) });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
