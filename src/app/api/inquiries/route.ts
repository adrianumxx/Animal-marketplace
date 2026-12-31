import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { getAuthUser, requireAuth } from "@/lib/auth";
import { PUBLIC_LISTING_SUMMARY } from "@/lib/listing-format";
import { connectDB } from "@/lib/mongodb";
import { Inquiry, Listing, SellerProfile, ShelterProfile, VetProfile, User } from "@/lib/models";
import { createNotification } from "@/lib/notifications";

const oid = /^[a-f0-9]{24}$/i;

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    await connectDB();
    const rows = await Inquiry.find({ buyer_user_id: user.userId })
      .sort({ created_at: -1 })
      .populate({ path: "listing_id", select: PUBLIC_LISTING_SUMMARY, populate: [{ path: "breed_id" }, { path: "seller_id", select: "business_name slug" }] })
      .lean();
    return NextResponse.json({ inquiries: rows });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}

const inquirySchema = z.object({
  listing_id: z.string().regex(oid).optional(),
  seller_id: z.string().regex(oid).optional(),
  shelter_id: z.string().regex(oid).optional(),
  vet_id: z.string().regex(oid).optional(),
  buyer_name: z.string().trim().min(2).max(120).optional(),
  buyer_email: z.string().email().trim().toLowerCase().optional(),
  buyer_phone: z.string().trim().max(40).optional().nullable(),
  message: z.string().trim().min(2).max(4000),
});

interface Recipient { userId: string; label: string }
interface RecipientIds { listing_id?: string; seller_id?: string; shelter_id?: string; vet_id?: string }

/** Find who receives the message; null when the listing is not active or the profile does not exist. */
async function resolveRecipient(ids: RecipientIds): Promise<Recipient | null> {
  let { seller_id, shelter_id } = ids as { seller_id?: unknown; shelter_id?: unknown };
  let label = "your profile";
  if (ids.listing_id) {
    const listing = await Listing.findOne({ _id: ids.listing_id, status: "active" })
      .select("seller_id shelter_id title")
      .lean<{ seller_id?: unknown; shelter_id?: unknown; title?: { en?: string } }>();
    if (!listing) return null;
    seller_id = listing.seller_id;
    shelter_id = listing.shelter_id;
    label = listing.title?.en || "your listing";
  }
  const Model = seller_id ? SellerProfile : shelter_id ? ShelterProfile : VetProfile;
  const profile = await Model.findById(seller_id || shelter_id || ids.vet_id).select("user_id").lean<{ user_id?: unknown }>();
  return profile?.user_id ? { userId: String(profile.user_id), label } : null;
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, "inquiries:create", { limit: 8, windowMs: 60_000 });
    if (limited) return limited;

    const parsed = await parseJson(request, inquirySchema);
    if (parsed instanceof NextResponse) return parsed;
    const { listing_id, seller_id, shelter_id, vet_id, buyer_phone, message } = parsed;

    if (!listing_id && !seller_id && !shelter_id && !vet_id) {
      return NextResponse.json({ error: "Missing recipient" }, { status: 400 });
    }

    const user = await getAuthUser(request);
    await connectDB();

    const target = await resolveRecipient(parsed);
    if (!target) return NextResponse.json({ error: "This listing or profile is no longer available" }, { status: 404 });
    if (user && target.userId === user.userId) {
      return NextResponse.json({ error: "You cannot message yourself" }, { status: 400 });
    }

    // Resolve buyer identity: prefer the form, else the logged-in user. Profile-level messages require login.
    let buyer_name = parsed.buyer_name;
    let buyer_email = parsed.buyer_email;
    if ((!buyer_name || !buyer_email) && user) {
      const u = await User.findById(user.userId).select("full_name email").lean<{ full_name?: string; email?: string }>();
      buyer_name = buyer_name || u?.full_name || u?.email || "Member";
      buyer_email = buyer_email || u?.email || "";
    }
    if (!buyer_name || !buyer_email) {
      return NextResponse.json({ error: "Sign in to send a message" }, { status: 401 });
    }

    const inquiry = await Inquiry.create({
      listing_id: listing_id ?? null,
      seller_id: seller_id ?? null,
      shelter_id: shelter_id ?? null,
      vet_id: vet_id ?? null,
      buyer_user_id: user?.userId ?? null,
      buyer_name, buyer_email,
      buyer_phone: buyer_phone || null,
      message,
      status: "new",
    });

    if (listing_id) await Listing.updateOne({ _id: listing_id }, { $inc: { inquiry_count: 1 } });

    // The message is already stored: a failed notification must not make the buyer send it twice.
    try {
      await createNotification({
        userId: target.userId,
        type: "inquiry",
        title: "New message",
        body: `${buyer_name} sent you a message about ${target.label}.`,
        link: `/messages?c=${String(inquiry._id)}`,
      });
    } catch (error) {
      console.error("Inquiry notification failed:", error);
    }

    return NextResponse.json({ success: true, id: String(inquiry._id) }, { status: 201 });
  } catch (error) {
    console.error("Inquiry API error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
