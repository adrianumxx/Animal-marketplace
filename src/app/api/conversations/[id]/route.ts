import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { requireAuth } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Inquiry, Listing, SellerProfile, ShelterProfile, VetProfile, Message } from "@/lib/models";
import { CONVERSATION_POPULATE, providerName } from "@/lib/conversations";
import { createNotification } from "@/lib/notifications";
import { clientRatings } from "@/lib/reviews";

async function profileOwner(Model: typeof SellerProfile | typeof ShelterProfile | typeof VetProfile, id: unknown): Promise<string | null> {
  if (!id) return null;
  const p = await Model.findById(id).select("user_id").lean<{ user_id?: unknown }>();
  return p?.user_id ? String(p.user_id) : null;
}

function err(e: unknown) {
  const m = e instanceof Error ? e.message : "Error";
  return NextResponse.json({ error: m }, { status: m === "Unauthorized" ? 401 : m === "Forbidden" ? 403 : 500 });
}

async function ownerUserIdOf(listingId: unknown): Promise<string | null> {
  const listing = await Listing.findById(listingId).select("seller_id shelter_id").lean<{ seller_id?: unknown; shelter_id?: unknown }>();
  if (listing?.seller_id) return profileOwner(SellerProfile, listing.seller_id);
  return profileOwner(ShelterProfile, listing?.shelter_id);
}

async function authorize(id: string, userId: string) {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  const inquiry = await Inquiry.findById(id).populate(CONVERSATION_POPULATE).lean<Record<string, unknown>>();
  if (!inquiry) return null;
  const buyerUserId = inquiry.buyer_user_id ? String(inquiry.buyer_user_id) : null;
  let ownerUserId: string | null = null;
  if (inquiry.listing_id) ownerUserId = await ownerUserIdOf((inquiry.listing_id as Record<string, unknown>)._id);
  else if (inquiry.seller_id) ownerUserId = await profileOwner(SellerProfile, inquiry.seller_id);
  else if (inquiry.shelter_id) ownerUserId = await profileOwner(ShelterProfile, inquiry.shelter_id);
  else if (inquiry.vet_id) ownerUserId = await profileOwner(VetProfile, inquiry.vet_id);
  const isBuyer = buyerUserId === userId;
  const isOwner = ownerUserId === userId;
  if (!isBuyer && !isOwner) return null;
  return { inquiry, buyerUserId, ownerUserId, isBuyer };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth(req);
    const { id } = await params;
    await connectDB();
    const ctx = await authorize(id, user.userId);
    if (!ctx) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    await Message.updateMany({ inquiry_id: id, sender_id: { $ne: user.userId }, read: false }, { $set: { read: true } });
    if (!ctx.isBuyer) await Inquiry.updateOne({ _id: id, status: "new" }, { $set: { status: "read" } });
    const msgs = await Message.find({ inquiry_id: id }).sort({ created_at: 1 }).lean();

    const inq = ctx.inquiry;
    const listing = (inq.listing_id as { _id?: unknown; title?: { en?: string } }) ?? {};
    return NextResponse.json({
      conversation: {
        id,
        listing_id: listing._id ? String(listing._id) : null,
        listing_title: listing._id ? (listing.title?.en ?? "Listing") : "Direct message",
        counterpart: ctx.isBuyer ? providerName(ctx.inquiry) : (inq.buyer_name as string),
        visit: inq.visit_at ? "confirmed" : inq.vet_id && !ctx.isBuyer && ctx.buyerUserId ? "confirmable" : null,
        ...(!ctx.isBuyer && ctx.buyerUserId ? { client_rating: (await clientRatings([ctx.buyerUserId])).get(ctx.buyerUserId) } : {}),
      },
      messages: [
        { id: "root", body: inq.message as string, mine: ctx.isBuyer, created_at: inq.created_at },
        ...msgs.map((m) => ({ id: String((m as Record<string, unknown>)._id), body: m.body as string, mine: String(m.sender_id) === user.userId, created_at: m.created_at })),
      ],
    });
  } catch (e) { return err(e); }
}

const postSchema = z.object({ body: z.string().trim().min(1).max(4000) });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const limited = await rateLimit(req, "messages:send", { limit: 30, windowMs: 60_000 });
    if (limited) return limited;
    const user = await requireAuth(req);
    const { id } = await params;
    const parsed = await parseJson(req, postSchema);
    if (parsed instanceof NextResponse) return parsed;
    await connectDB();
    const ctx = await authorize(id, user.userId);
    if (!ctx) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const msg = await Message.create({ inquiry_id: id, sender_id: user.userId, body: parsed.body });

    if (!ctx.isBuyer) await Inquiry.updateOne({ _id: id }, { $set: { status: "replied" } });
    const otherId = ctx.isBuyer ? ctx.ownerUserId : ctx.buyerUserId;
    if (otherId) {
      await createNotification({ userId: otherId, type: "inquiry", title: "New message", body: parsed.body.slice(0, 80), link: `/messages?c=${id}` });
    }

    return NextResponse.json({ message: { id: String(msg._id), body: msg.body, mine: true, created_at: msg.created_at } }, { status: 201 });
  } catch (e) { return err(e); }
}
