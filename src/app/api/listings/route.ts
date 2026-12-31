import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { getAuthUser, requirePermission } from "@/lib/auth";
import { formatListing, LISTING_POPULATE, listingImageSchema, MAX_LISTING_IMAGES } from "@/lib/listing-format";
import { escapeRegex, parsePageSize, parsePositiveInt } from "@/lib/listing-rules";
import { CONFIRM_EMAIL, mailReady } from "@/lib/mail";
import { endOldPromotions } from "@/lib/promotions";
import { APPROVAL_NEEDED, isAdBlocked } from "@/lib/selling";
import { connectDB } from "@/lib/mongodb";
import { Breed, Listing, Species, SellerProfile, ShelterProfile } from "@/lib/models";

const listingStatusSchema = z.enum(["draft", "pending_review", "active", "sold", "expired", "archived"]);
const oid = z.string().regex(/^[a-f0-9]{24}$/i);
const listingCreateSchema = z.object({
  listing_type: z.enum(["sale", "adoption"]).optional().default("sale"),
  species_id: oid,
  breed_id: oid.optional().nullable(),
  title_en: z.string().trim().min(2).max(180),
  title_fr: z.string().trim().max(180).optional().default(""),
  title_nl: z.string().trim().max(180).optional().default(""),
  description_en: z.string().trim().max(8000).optional().default(""),
  description_fr: z.string().trim().max(8000).optional().default(""),
  description_nl: z.string().trim().max(8000).optional().default(""),
  price: z.coerce.number().int().min(0).max(100_000_000).optional().default(0),
  price_negotiable: z.boolean().optional().default(false),
  gender: z.enum(["male", "female"]).optional().nullable(),
  age_weeks: z.coerce.number().int().min(0).max(2600).optional().nullable(),
  color: z.string().trim().max(80).optional().nullable(),
  microchip_number: z.string().trim().max(80).optional().nullable(),
  passport_number: z.string().trim().max(80).optional().nullable(),
  vaccinated: z.boolean().optional().default(false),
  dewormed: z.boolean().optional().default(false),
  vet_checked: z.boolean().optional().default(false),
  pedigree: z.boolean().optional().default(false),
  pedigree_organization: z.string().trim().max(120).optional().nullable(),
  ready_date: z.string().trim().max(40).optional().nullable(),
  health_guarantee: z.boolean().optional().default(false),
  location_city: z.string().trim().max(120).optional().nullable(),
  location_country: z.string().trim().min(2).max(3).optional().default("BE"),
  status: listingStatusSchema.optional().default("draft"),
  images: z.array(listingImageSchema).max(MAX_LISTING_IMAGES).optional().default([]),
}).refine((p) => p.listing_type === "adoption" || p.price > 0, { path: ["price"], message: "A sale needs a price" });


export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await getAuthUser(req);
    const sp = req.nextUrl.searchParams;

    const search = sp.get("search") ?? "";
    const species = sp.get("species") ?? "";
    const location = sp.get("location") ?? "";
    const minPrice = parsePositiveInt(sp.get("min_price"));
    const maxPrice = parsePositiveInt(sp.get("max_price"));
    const minAge = parsePositiveInt(sp.get("min_age"));
    const maxAge = parsePositiveInt(sp.get("max_age"));
    const gender = sp.get("gender") ?? "";
    const pedigree = sp.get("pedigree") === "true";
    const verified = sp.get("verified") === "true";
    const sellerId = sp.get("seller_id") ?? "";
    const type = sp.get("type") ?? "";
    const sort = sp.get("sort") ?? "newest";
    const page = parsePositiveInt(sp.get("page"), 1);
    const pageSize = parsePageSize(sp.get("page_size"));

    const and: Record<string, unknown>[] = [];
    const filter: Record<string, unknown> = {};

    const shelterId = sp.get("shelter_id") ?? "";
    let forOwner = false;
    if (/^[a-f0-9]{24}$/i.test(sellerId)) {
      const owner = await SellerProfile.findById(sellerId).select("user_id").lean<{ user_id: unknown }>();
      forOwner = Boolean(user && owner && String(owner.user_id) === user.userId);
      filter.seller_id = sellerId;
    } else if (/^[a-f0-9]{24}$/i.test(shelterId)) {
      const owner = await ShelterProfile.findById(shelterId).select("user_id").lean<{ user_id: unknown }>();
      forOwner = Boolean(user && owner && String(owner.user_id) === user.userId);
      filter.shelter_id = shelterId;
    }
    if (!forOwner) filter.status = "active";

    if (species) {
      const s = await Species.findOne({ slug: species }).select("_id").lean<{ _id: unknown }>();
      filter.species_id = s?._id ?? null;
    }
    if (minPrice || maxPrice) filter.price = { ...(minPrice ? { $gte: minPrice } : {}), ...(maxPrice ? { $lte: maxPrice } : {}) };
    if (minAge || maxAge) filter.age_weeks = { ...(minAge ? { $gte: minAge } : {}), ...(maxAge ? { $lte: maxAge } : {}) };
    if (gender) filter.gender = gender;
    if (type === "sale" || type === "adoption") filter.listing_type = type;
    if (pedigree) filter.pedigree = true;
    if (sp.get("guarantee") === "true") filter.health_guarantee = true;
    if (verified) {
      const [sellerIds, shelterIds] = await Promise.all([
        SellerProfile.find({ verification_status: "verified" }).distinct("_id"),
        ShelterProfile.find({ verification_status: "verified" }).distinct("_id"),
      ]);
      and.push({ $or: [{ seller_id: { $in: sellerIds } }, { shelter_id: { $in: shelterIds } }] });
    }
    if (location) and.push({ $or: [{ location_city: new RegExp(escapeRegex(location), "i") }, { location_country: location.toUpperCase() }] });
    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      const localizedMatch = (field: string) => ["en", "fr", "nl"].map((locale) => ({ [`${field}.${locale}`]: pattern }));
      const breedIds = await Breed.find({ $or: localizedMatch("name") }).distinct("_id");
      and.push({
        $or: [
          ...localizedMatch("title"),
          ...localizedMatch("description"),
          { location_city: pattern },
          { breed_id: { $in: breedIds } },
        ],
      });
    }
    if (and.length) filter.$and = and;

    const sortObj: Record<string, 1 | -1> =
      sort === "price_asc" ? { price: 1 } :
      sort === "price_desc" ? { price: -1 } :
      sort === "most_viewed" ? { view_count: -1 } : { is_featured: -1, created_at: -1 };
    await endOldPromotions();

    const total = await Listing.countDocuments(filter);
    const rows = await Listing.find(filter)
      .sort(sortObj)
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .populate(LISTING_POPULATE)
      .lean();

    return NextResponse.json({
      listings: rows.map((r) => formatListing(r as Record<string, unknown>, { forOwner })),
      total,
      page,
      page_size: pageSize,
      total_pages: Math.ceil(total / pageSize),
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimit(req, "listings:create", { limit: 30, windowMs: 60_000 });
    if (limited) return limited;

    const parsed = await parseJson(req, listingCreateSchema);
    if (parsed instanceof NextResponse) return parsed;
    const p = parsed;
    const isAdoption = p.listing_type === "adoption";

    let user;
    try {
      user = await requirePermission(isAdoption ? "create_adoption_listing" : "create_sale_listing", req);
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      if (m === "Unauthorized") return NextResponse.json({ error: m }, { status: 401 });
      if (m === "Forbidden") {
        return NextResponse.json({ error: "Your profile must be verified before you can publish" }, { status: 403 });
      }
      throw e;
    }

    await connectDB();
    const owner = isAdoption
      ? await ShelterProfile.findOne({ user_id: user.userId }).select("_id").lean<{ _id: unknown }>()
      : await SellerProfile.findOne({ user_id: user.userId }).select("_id").lean<{ _id: unknown }>();
    if (!owner) return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    if (p.status !== "draft") {
      if (!user.email_verified && mailReady()) return NextResponse.json({ error: CONFIRM_EMAIL }, { status: 403 });
      if (!isAdoption && (await isAdBlocked({ sellerId: owner._id, speciesId: p.species_id, country: p.location_country }))) return NextResponse.json({ error: APPROVAL_NEEDED }, { status: 403 });
    }
    const safeStatus = p.status === "active" ? "pending_review" : p.status;

    const created = await Listing.create({
      seller_id: isAdoption ? null : owner._id,
      shelter_id: isAdoption ? owner._id : null,
      listing_type: p.listing_type,
      owner_capability: isAdoption ? "shelter" : "seller",
      species_id: p.species_id,
      breed_id: p.breed_id || null,
      title: { en: p.title_en, fr: p.title_fr || p.title_en, nl: p.title_nl || p.title_en },
      description: { en: p.description_en, fr: p.description_fr || p.description_en, nl: p.description_nl || p.description_en },
      price: isAdoption ? 0 : p.price,
      price_negotiable: p.price_negotiable,
      gender: p.gender || null,
      age_weeks: p.age_weeks ?? null,
      color: p.color || null,
      microchip_number: p.microchip_number || null,
      passport_number: p.passport_number || null,
      vaccinated: p.vaccinated,
      dewormed: p.dewormed,
      vet_checked: p.vet_checked,
      pedigree: p.pedigree,
      pedigree_organization: p.pedigree_organization || null,
      ready_date: p.ready_date || null,
      health_guarantee: !isAdoption && p.health_guarantee,
      location_city: p.location_city || null,
      location_country: p.location_country,
      status: safeStatus,
      images: p.images,
    });

    const populated = await Listing.findById(created._id).populate(LISTING_POPULATE).lean();
    return NextResponse.json({ listing: formatListing(populated as Record<string, unknown>, { forOwner: true }) }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
