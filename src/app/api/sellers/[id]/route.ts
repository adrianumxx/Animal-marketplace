import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { isAllowedImageUrl } from "@/lib/listing-rules";
import { getAuthUser } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { SellerProfile } from "@/lib/models";

const imageUrl = z.string().max(500).refine((v) => v === "" || isAllowedImageUrl(v), "Unsupported image address");
const webUrl = z.string().trim().max(200).refine((v) => v === "" || /^https?:\/\//i.test(v), "Start the address with https://");
const sellerUpdateSchema = z.object({
  business_name: z.string().trim().min(2).max(160).optional(),
  location_city: z.string().trim().max(120).nullable().optional(),
  location_country: z.string().trim().min(2).max(3).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  website_url: webUrl.nullable().optional(),
  approval_number: z.string().trim().max(80).nullable().optional(),
  years_experience: z.coerce.number().int().min(0).max(80).optional(),
  cover_url: imageUrl.nullable().optional(),
  avatar_url: imageUrl.nullable().optional(),
  bio_en: z.string().trim().max(3000).optional(),
  bio_fr: z.string().trim().max(3000).optional(),
  bio_nl: z.string().trim().max(3000).optional(),
});
const PROFILE_FIELDS = [
  "business_name", "location_city", "location_country", "phone", "website_url", "approval_number", "years_experience", "cover_url", "avatar_url",
] as const;
const PUBLIC_FIELDS = [
  ...PROFILE_FIELDS, "slug", "tier", "has_breeder_profile", "species_specializations", "verification_status", "verified_at", "badge_level",
  "response_rate", "response_time_hours", "total_listings", "total_sales", "review_count", "created_at",
] as const;

/** Public shape: no email, user id, billing data or moderation notes. */
function formatSeller(row: Record<string, unknown>) {
  const bio = (row.bio as Record<string, string> | null | undefined) ?? {};
  return {
    ...Object.fromEntries(PUBLIC_FIELDS.map((key) => [key, row[key] ?? null])),
    id: String(row._id),
    bio_en: bio.en ?? "",
    bio_fr: bio.fr ?? "",
    bio_nl: bio.nl ?? "",
    rating: Number(row.rating ?? 0),
  };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Seller not found" }, { status: 404 });
    await connectDB();
    const seller = await SellerProfile.findById(id).lean();
    if (!seller) return NextResponse.json({ error: "Seller not found" }, { status: 404 });
    return NextResponse.json({ seller: formatSeller(seller as Record<string, unknown>) });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const limited = await rateLimit(req, "profile:update", { limit: 20, windowMs: 60_000 });
    if (limited) return limited;
    const { id } = await params;
    if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Seller not found" }, { status: 404 });
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const seller = await SellerProfile.findOne({ _id: id, user_id: user.userId });
    if (!seller) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const parsed = await parseJson(req, sellerUpdateSchema);
    if (parsed instanceof NextResponse) return parsed;
    const body = parsed;
    // An approval number allows dog and cat ads, so a new one has to be checked by a person.
    const newNumber = body.approval_number?.trim();
    if (newNumber && newNumber !== seller.approval_number) seller.verification_status = "pending";
    for (const key of PROFILE_FIELDS) {
      if (body[key] !== undefined) (seller as Record<string, unknown>)[key] = body[key];
    }
    if ("bio_en" in body || "bio_fr" in body || "bio_nl" in body) {
      seller.bio = {
        en: body.bio_en ?? seller.bio?.en ?? "",
        fr: body.bio_fr ?? seller.bio?.fr ?? "",
        nl: body.bio_nl ?? seller.bio?.nl ?? "",
      };
    }
    await seller.save();
    const populated = await SellerProfile.findById(id).lean();
    return NextResponse.json({ seller: formatSeller(populated as Record<string, unknown>) });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
