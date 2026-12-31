import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { getAuthUser } from "@/lib/auth";
import { CONFIRM_EMAIL, mailReady } from "@/lib/mail";
import { APPROVAL_NEEDED, isAdBlocked } from "@/lib/selling";
import { connectDB } from "@/lib/mongodb";
import { Deal, Inquiry, Listing, RecentlyViewed } from "@/lib/models";
import { mergeLocalized, nextListingStatus } from "@/lib/listing-rules";
import { formatListing, LISTING_POPULATE, listingImageSchema, MAX_LISTING_IMAGES } from "@/lib/listing-format";

const MAX_TITLE = 180;
const MAX_DESCRIPTION = 8000;
const isOid = (id: string) => /^[a-f0-9]{24}$/i.test(id);

const listingUpdateSchema = z.object({
  price: z.coerce.number().int().positive().max(100_000_000).optional(),
  price_negotiable: z.boolean().optional(),
  gender: z.enum(["male", "female"]).optional().nullable(),
  age_weeks: z.coerce.number().int().min(0).max(2600).optional().nullable(),
  color: z.string().trim().max(80).optional().nullable(),
  microchip_number: z.string().trim().max(80).optional().nullable(),
  passport_number: z.string().trim().max(80).optional().nullable(),
  vaccinated: z.boolean().optional(),
  dewormed: z.boolean().optional(),
  vet_checked: z.boolean().optional(),
  pedigree: z.boolean().optional(),
  pedigree_organization: z.string().trim().max(120).optional().nullable(),
  ready_date: z.string().trim().max(40).optional().nullable(),
  health_guarantee: z.boolean().optional(),
  location_city: z.string().trim().max(120).optional().nullable(),
  location_country: z.string().trim().min(2).max(3).optional(),
  breed_id: z.string().regex(/^[a-f0-9]{24}$/i).optional().nullable(),
  images: z.array(listingImageSchema).max(MAX_LISTING_IMAGES).optional(),
  title_en: z.string().trim().min(2).max(MAX_TITLE).optional(),
  title_fr: z.string().trim().max(MAX_TITLE).optional(),
  title_nl: z.string().trim().max(MAX_TITLE).optional(),
  description_en: z.string().trim().max(MAX_DESCRIPTION).optional(),
  description_fr: z.string().trim().max(MAX_DESCRIPTION).optional(),
  description_nl: z.string().trim().max(MAX_DESCRIPTION).optional(),
  status: z.enum(["draft", "pending_review", "active", "sold", "expired", "archived"]).optional(),
});

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!isOid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const user = await getAuthUser(req);
    await connectDB();

    const doc = await Listing.findById(id).populate(LISTING_POPULATE);
    if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const ownerUserId = ownerUserIdOf(doc);
    if (doc.status !== "active" && (!user || ownerUserId !== user.userId)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await Listing.updateOne({ _id: id }, { $inc: { view_count: 1 } });

    // Per-customer memory: remember what this user viewed
    if (user) {
      await RecentlyViewed.updateOne(
        { user_id: user.userId, listing_id: id },
        { $set: { viewed_at: new Date() } },
        { upsert: true }
      );
    }

    return NextResponse.json({ listing: formatListing(doc.toObject()) });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

const RESERVED = "This animal is reserved. Finish or refund the reservation first.";
const isReserved = (id: string) => Deal.exists({ listing_id: id, reserving: true });

type OwnedDoc = { seller_id?: unknown; shelter_id?: unknown };
function ownerUserIdOf(doc: OwnedDoc): string {
  const owner = (doc.seller_id ?? doc.shelter_id) as { user_id?: unknown } | null;
  return String(owner?.user_id ?? "");
}

async function assertOwner(id: string, userId: string) {
  const doc = await Listing.findById(id).populate([
    { path: "seller_id", select: "user_id" },
    { path: "shelter_id", select: "user_id" },
  ]);
  if (!doc) return null;
  return ownerUserIdOf(doc) === userId ? doc : null;
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const limited = await rateLimit(req, "listings:update", { limit: 60, windowMs: 60_000 });
    if (limited) return limited;

    const { id } = await params;
    if (!isOid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const owned = await assertOwner(id, user.userId);
    if (!owned) return NextResponse.json({ error: "Not found or forbidden" }, { status: 403 });

    const parsed = await parseJson(req, listingUpdateSchema);
    if (parsed instanceof NextResponse) return parsed;
    const body = parsed as Record<string, unknown>;
    const updates: Record<string, unknown> = {};
    const direct = ["price", "price_negotiable", "gender", "age_weeks", "color", "microchip_number", "passport_number", "vaccinated", "dewormed", "vet_checked", "pedigree", "pedigree_organization", "ready_date", "location_city", "location_country", "breed_id", "images"];
    for (const key of direct) if (key in body) updates[key] = body[key];

    if (owned.listing_type === "sale" && "health_guarantee" in body) updates.health_guarantee = body.health_guarantee;

    const title = mergeLocalized(owned.title, body, "title");
    if (title) updates.title = title;
    const description = mergeLocalized(owned.description, body, "description");
    if (description) updates.description = description;
    const status = nextListingStatus(owned.status, body.status as string | undefined, Object.keys(updates));
    if (body.status && status !== owned.status && (await isReserved(id))) return NextResponse.json({ error: RESERVED }, { status: 409 });
    if (["pending_review", "active"].includes(status)) {
      if (status !== owned.status && !user.email_verified && mailReady()) return NextResponse.json({ error: CONFIRM_EMAIL }, { status: 403 });
      const country = String(updates.location_country ?? owned.location_country);
      if (await isAdBlocked({ sellerId: owned.seller_id, speciesId: owned.species_id, country })) return NextResponse.json({ error: APPROVAL_NEEDED }, { status: 403 });
    }
    if (status !== owned.status) updates.status = status;

    if (Object.keys(updates).length === 0) return NextResponse.json({ error: "No valid fields" }, { status: 400 });

    await Listing.updateOne({ _id: id }, { $set: updates });
    const populated = await Listing.findById(id).populate(LISTING_POPULATE).lean();
    return NextResponse.json({ listing: formatListing(populated as Record<string, unknown>, { forOwner: true }) });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!isOid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const owned = await assertOwner(id, user.userId);
    if (!owned) return NextResponse.json({ error: "Not found or forbidden" }, { status: 403 });

    if (await isReserved(id)) return NextResponse.json({ error: RESERVED }, { status: 409 });
    // The listing is what ties its conversations to the owner, so hand them over before it goes.
    await Inquiry.updateMany({ listing_id: id }, { $set: { seller_id: owned.seller_id ?? null, shelter_id: owned.shelter_id ?? null } });
    await Listing.deleteOne({ _id: id });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
