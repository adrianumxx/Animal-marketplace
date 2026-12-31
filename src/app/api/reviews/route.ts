import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { requirePermission } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Review, SellerProfile } from "@/lib/models";

const reviewSchema = z.object({
  seller_id: z.string().regex(/^[a-f0-9]{24}$/i),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().default(""),
  body: z.string().trim().max(3000).optional().default(""),
});

export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, "reviews:create", { limit: 6, windowMs: 60_000 });
    if (limited) return limited;

    let user;
    try {
      user = await requirePermission("leave_review", req);
    } catch (e) {
      if (e instanceof Error && e.message === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      if (e instanceof Error && e.message === "Forbidden") {
        return NextResponse.json({ error: "Reviews are open only after a completed purchase" }, { status: 403 });
      }
      throw e;
    }

    const parsed = await parseJson(req, reviewSchema);
    if (parsed instanceof NextResponse) return parsed;
    const { seller_id, rating, title, body: reviewBody } = parsed;

    await connectDB();
    const seller = await SellerProfile.findById(seller_id).select("user_id").lean<{ user_id: unknown }>();
    if (!seller) return NextResponse.json({ error: "Seller not found" }, { status: 404 });
    if (String(seller.user_id) === user.userId) {
      return NextResponse.json({ error: "You cannot review your own profile" }, { status: 403 });
    }
    const existing = await Review.findOne({ reviewer_id: user.userId, seller_id }).lean();
    if (existing) return NextResponse.json({ error: "You already reviewed this seller" }, { status: 409 });

    const review = await Review.create({
      reviewer_id: user.userId,
      seller_id,
      rating,
      title: title || null,
      body: reviewBody || null,
    });
    const ratings = await Review.find({ seller_id }).select("rating").lean<{ rating: number }[]>();
    const average = ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length;
    await SellerProfile.updateOne(
      { _id: seller_id },
      { $set: { rating: Math.round(average * 100) / 100, review_count: ratings.length } }
    );
    return NextResponse.json({ review }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const seller_id = req.nextUrl.searchParams.get("seller_id");
    if (!seller_id || !/^[a-f0-9]{24}$/i.test(seller_id)) return NextResponse.json({ error: "seller_id required" }, { status: 400 });

    await connectDB();
    const rows = await Review.find({ seller_id })
      .sort({ created_at: -1 })
      .populate({ path: "reviewer_id", select: "full_name" })
      .lean();
    const reviews = rows.map((r) => {
      const reviewer = (r.reviewer_id as Record<string, unknown>) ?? {};
      return { ...r, id: String((r as Record<string, unknown>)._id), reviewer_name: (reviewer.full_name as string) ?? "Buyer" };
    });
    return NextResponse.json({ reviews });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
