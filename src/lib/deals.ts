import { randomInt } from "crypto";
import { connectDB } from "@/lib/mongodb";
import { Deal, Listing, SellerProfile, ShelterProfile, User } from "@/lib/models";
import { createNotification } from "@/lib/notifications";
import { dealAllowsReview, targetKey } from "@/lib/review-rules";
import { clientRatings, dealTarget, inviteBoth, reviewedBy } from "@/lib/reviews";
import {
  allowedActions, CODE_LENGTH, dealAmounts, GUARANTEE_DAYS, guaranteeUntil, holdUntil, isOpen, isOverdue, isReserving, MAX_CODE_ATTEMPTS, nextDealStatus, respondBy,
  type DealAction, type DealActor, type DealKind, type DealStatus, type Remedy,
} from "@/lib/deal-rules";

const MAX_DEALS = 100;
const DUPLICATE_KEY = 11000;
const DEALS_PATH = "/deals";

interface DealRow {
  _id: unknown; listing_id: unknown; buyer_id: unknown; owner_user_id: unknown; seller_id: unknown; shelter_id: unknown;
  kind: DealKind; title: Record<string, string>; image: string | null; price: number; deposit: number; commission: number; payout: number;
  status: DealStatus; hold_until: Date | null; respond_by: Date | null; handover_code?: string | null; problem: string | null; owner_reply: string | null; created_at: Date;
  guarantee?: boolean; guarantee_until?: Date | null; remedy?: Remedy | null;
}
interface OwnerProfile { _id: unknown; user_id: unknown; tier?: number; verification_status?: string }
interface ListingRow {
  seller_id: OwnerProfile | null; shelter_id: OwnerProfile | null; status: string; listing_type: DealKind;
  price: number; title: Record<string, string>; images: { url?: string }[]; health_guarantee?: boolean;
}

/** An expected refusal, with the HTTP status the API should answer. */
export class DealError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "DealError";
  }
}

const isDuplicate = (error: unknown) => (error as { code?: number } | null)?.code === DUPLICATE_KEY;
const stateOf = (deal: DealRow) => ({ status: deal.status, holdUntil: deal.hold_until, respondBy: deal.respond_by, guarantee: deal.guarantee, guaranteeUntil: deal.guarantee_until });

let indexes: Promise<void> | null = null;
/** The unique indexes prevent double reservations, so they must exist before the first deal. */
async function ready(): Promise<void> {
  await connectDB();
  indexes ??= Deal.createIndexes().catch((error: unknown) => {
    indexes = null;
    throw error;
  });
  await indexes;
}

/** Closes what nobody answered or paid in time, which also frees the animal. */
async function closeExpired(): Promise<void> {
  const now = new Date();
  const late = { status: { $in: ["requested", "accepted"] }, respond_by: { $lte: now } };
  await Deal.updateMany(late, {
    $set: { status: "expired", open: false, reserving: false },
    $push: { events: { action: "expire", by: "system", at: now } },
  });
  await finishGuarantees(now);
}

/** Thirty days without a report: the owner is paid and both sides can review each other. */
async function finishGuarantees(now: Date): Promise<void> {
  const over = await Deal.find({ status: "guarantee", guarantee_until: { $lte: now } }).limit(MAX_DEALS).lean<DealRow[]>();
  await Promise.all(over.map(async (deal) => {
    const closed = await Deal.updateOne(
      { _id: deal._id, status: "guarantee" },
      { $set: { status: "completed", open: false, reserving: false }, $push: { events: { action: "guarantee_end", by: "system", at: now } } }
    );
    if (closed.modifiedCount !== 1) return;
    await notify(String(deal.owner_user_id), "The health guarantee ended. The Safe Deal is complete.", deal.title.en);
    inviteBoth(dealTarget(deal, "buyer"), String(deal.buyer_id));
  }));
}

export async function createDeal(listingId: string, buyerId: string): Promise<string> {
  await ready();
  await closeExpired();
  const listing = await Listing.findById(listingId).populate([
    { path: "seller_id", select: "user_id tier verification_status" },
    { path: "shelter_id", select: "user_id verification_status" },
  ]).lean<ListingRow>();
  const owner = listing?.seller_id ?? listing?.shelter_id;
  if (!listing || !owner || listing.status !== "active") throw new DealError("This animal is no longer available", 404);
  if (owner.verification_status !== "verified") throw new DealError("This profile is not verified yet", 403);
  if (String(owner.user_id) === buyerId) throw new DealError("You cannot reserve your own animal", 403);
  if (await Deal.exists({ listing_id: listingId, reserving: true })) throw new DealError("This animal is already reserved", 409);

  try {
    const deal = await Deal.create({
      listing_id: listingId, buyer_id: buyerId, owner_user_id: owner.user_id,
      seller_id: listing.seller_id?._id ?? null, shelter_id: listing.shelter_id?._id ?? null,
      kind: listing.listing_type, title: listing.title, image: listing.images[0]?.url ?? null, price: listing.price,
      ...dealAmounts(listing.listing_type, listing.price),
      guarantee: listing.listing_type === "sale" && Boolean(listing.health_guarantee),
      payment_mode: "test", respond_by: respondBy("requested", new Date()), events: [{ action: "request", by: "buyer", at: new Date() }],
    });
    await notify(String(owner.user_id), "Someone wants to reserve your animal", listing.title.en);
    return String(deal._id);
  } catch (error) {
    if (isDuplicate(error)) throw new DealError("You already asked to reserve this animal", 409);
    throw error;
  }
}

const notify = (userId: string, title: string, body?: string) => createNotification({ userId, type: "system", title, body, link: DEALS_PATH });

function actorOf(deal: DealRow, user: { userId: string; role: string }, action: DealAction): DealActor | null {
  if (String(deal.buyer_id) === user.userId) return "buyer";
  if (String(deal.owner_user_id) === user.userId) return "owner";
  return user.role === "admin" && (action === "refund" || action === "release") ? "admin" : null;
}

const NEWS: Record<DealAction, { to: DealActor[]; title: string }> = {
  accept: { to: ["buyer"], title: "Your reservation was accepted. Pay to hold the animal." },
  decline: { to: ["buyer"], title: "Your reservation was declined" },
  cancel: { to: ["owner"], title: "A buyer cancelled a reservation" },
  pay: { to: ["owner"], title: "The payment is on hold. You can arrange the visit." },
  confirm: { to: ["owner"], title: "The buyer confirmed. The Safe Deal is complete." },
  handover: { to: ["buyer"], title: "The handover code was used. The Safe Deal is complete." },
  report: { to: ["owner"], title: "The buyer reported a problem. PawTrust will look into it." },
  reply: { to: ["buyer"], title: "The owner answered your report" },
  settle: { to: ["owner"], title: "The buyer says the problem is solved" },
  refund: { to: ["buyer", "owner"], title: "The payment was refunded to the buyer" },
  release: { to: ["buyer", "owner"], title: "PawTrust closed the case and completed the Safe Deal" },
};

const GUARANTEE_STARTED = `The animal is home. The ${GUARANTEE_DAYS}-day health guarantee has started.`;

const newCode = () => String(randomInt(10 ** CODE_LENGTH)).padStart(CODE_LENGTH, "0");

/** Counts the attempt before comparing, so parallel guesses cannot get around the limit. */
async function checkCode(id: string, code: string): Promise<void> {
  const deal = await Deal.findOneAndUpdate(
    { _id: id, status: "held", code_attempts: { $lt: MAX_CODE_ATTEMPTS } }, { $inc: { code_attempts: 1 } }, { returnDocument: "after" }
  ).select("+handover_code").lean<{ handover_code: string | null; code_attempts: number }>();
  if (!deal) throw new DealError("Too many wrong codes. Ask the buyer to confirm from their account.", 429);
  if (!deal.handover_code || deal.handover_code !== code) {
    throw new DealError(`Wrong code. Attempts left: ${MAX_CODE_ATTEMPTS - deal.code_attempts}`, 400);
  }
}

interface Act { action: DealAction; note: string; remedy: Remedy | null }

function changesFor({ action, note, remedy }: Act, deal: DealRow, status: DealStatus, now: Date) {
  return {
    status, open: isOpen(status), reserving: isReserving(status), respond_by: respondBy(status, now),
    ...(action === "pay" ? { hold_until: holdUntil(now, deal.guarantee), handover_code: newCode() } : {}),
    ...(action === "report" ? { problem: note, remedy, owner_reply: null } : {}),
    ...(deal.status === "held" && status === "guarantee" ? { guarantee_until: guaranteeUntil(now) } : {}),
    ...(action === "reply" ? { owner_reply: note } : {}),
  };
}

export async function actOnDeal(id: string, act: Act, user: { userId: string; role: string }): Promise<DealStatus> {
  const { action, note, remedy } = act;
  await ready();
  const deal = await Deal.findById(id).lean<DealRow>();
  const actor = deal && actorOf(deal, user, action);
  if (!deal || !actor) throw new DealError("Reservation not found", 404);

  const now = new Date();
  const status = nextDealStatus(stateOf(deal), action, actor, now);
  if (!status) throw new DealError("This is no longer possible. Reload the page.", 409);
  if ((action === "report" || action === "reply") && !note) throw new DealError("Write what happened", 400);
  if (action === "report" && deal.status === "guarantee" && !remedy) throw new DealError("Choose what you would like", 400);
  if (action === "handover") await checkCode(id, note);
  const event = { action, by: actor, at: now, ...(note && action !== "handover" ? { note } : {}) };
  try {
    // Matching the old status makes two simultaneous clicks safe: only the first one wins.
    const updated = await Deal.updateOne(
      { _id: id, status: deal.status },
      { $set: changesFor(act, deal, status, now), $push: { events: event } }
    );
    if (updated.modifiedCount !== 1) throw new DealError("This is no longer possible. Reload the page.", 409);
  } catch (error) {
    if (isDuplicate(error)) throw new DealError("You already accepted another reservation for this animal", 409);
    throw error;
  }

  const handedOver = deal.status === "held" && status === "guarantee";
  if (status === "completed" || handedOver) await closeListing(deal);
  const recipients = { buyer: String(deal.buyer_id), owner: String(deal.owner_user_id), admin: "" };
  await Promise.all(NEWS[action].to.filter((to) => to !== actor).map((to) => notify(recipients[to], handedOver ? GUARANTEE_STARTED : NEWS[action].title, deal.title.en)));
  if (dealAllowsReview({ status, problem: deal.problem })) inviteBoth(dealTarget(deal, "buyer"), String(deal.buyer_id));
  return status;
}

/** The animal has a new home: hide the listing and close the requests from other people. */
async function closeListing(deal: DealRow): Promise<void> {
  await Listing.updateOne({ _id: deal.listing_id }, { $set: { status: "sold" } });
  const others = await Deal.find({ listing_id: deal.listing_id, status: "requested" }).select("buyer_id").lean<{ _id: unknown; buyer_id: unknown }[]>();
  await Deal.updateMany(
    { _id: { $in: others.map((other) => other._id) }, status: "requested" },
    { $set: { status: "declined", open: false }, $push: { events: { action: "decline", by: "system", at: new Date() } } }
  );
  await Promise.all(others.map((other) => notify(String(other.buyer_id), "This animal has found a home", deal.title.en)));
}

async function namesOf(model: typeof SellerProfile, field: string, ids: unknown[]): Promise<Map<string, string>> {
  const rows = await model.find({ _id: { $in: ids.filter(Boolean) } }).select(field).lean<Record<string, unknown>[]>();
  return new Map(rows.map((row) => [String(row._id), String(row[field] ?? "")]));
}

async function describe(deals: DealRow[], viewer: "buyer" | "owner", userId: string) {
  // These models share find/select/lean, but their union has no common call signature.
  const [sellers, shelters, buyers, reviewed, ratings] = await Promise.all([
    namesOf(SellerProfile, "business_name", deals.map((deal) => deal.seller_id)),
    namesOf(ShelterProfile as typeof SellerProfile, "organization_name", deals.map((deal) => deal.shelter_id)),
    viewer === "owner" ? namesOf(User as unknown as typeof SellerProfile, "full_name", deals.map((deal) => deal.buyer_id)) : new Map<string, string>(),
    reviewedBy(userId),
    viewer === "owner" ? clientRatings(deals.map((deal) => deal.buyer_id)) : null,
  ]);
  const now = new Date();
  return deals.map((deal) => ({
    id: String(deal._id), listing_id: String(deal.listing_id), kind: deal.kind, title: deal.title, image: deal.image,
    status: deal.status, viewer,
    counterpart: viewer === "owner" ? buyers.get(String(deal.buyer_id)) ?? "" : sellers.get(String(deal.seller_id)) ?? shelters.get(String(deal.shelter_id)) ?? "",
    price: deal.price, deposit: deal.deposit, hold_until: deal.hold_until, respond_by: deal.respond_by, created_at: deal.created_at, problem: deal.problem, owner_reply: deal.owner_reply,
    guarantee: Boolean(deal.guarantee), guarantee_until: deal.guarantee_until ?? null, remedy: deal.remedy ?? null,
    ...(viewer === "buyer" && deal.status === "held" ? { code: deal.handover_code } : {}),
    // The commission is between PawTrust and the owner.
    ...(viewer === "owner" ? { commission: deal.commission, payout: deal.payout } : {}),
    actions: allowedActions(stateOf(deal), viewer, now),
    ...(ratings ? { client_rating: ratings.get(String(deal.buyer_id)) } : {}),
    review_target: dealAllowsReview(deal) && !reviewed.has(targetKey(dealTarget(deal, viewer))) ? dealTarget(deal, viewer) : null,
  }));
}

export async function listDeals(userId: string) {
  await connectDB();
  await closeExpired();
  const load = (field: string) => Deal.find({ [field]: userId }).sort({ created_at: -1 }).limit(MAX_DEALS).select("+handover_code").lean<DealRow[]>();
  const [buying, selling] = await Promise.all([load("buyer_id"), load("owner_user_id")]);
  const [bought, sold] = await Promise.all([describe(buying, "buyer", userId), describe(selling, "owner", userId)]);
  return { buying: bought, selling: sold };
}

/** What the listing page needs to decide between the button, a link and "reserved". */
export async function listingDealState(listingId: string, userId: string | null): Promise<{ reserved: boolean; mine: boolean; own: boolean }> {
  await connectDB();
  await closeExpired();
  const [reserved, mine, listing] = await Promise.all([
    Deal.exists({ listing_id: listingId, reserving: true }),
    userId ? Deal.exists({ listing_id: listingId, buyer_id: userId, open: true }) : null,
    userId ? Listing.findById(listingId).select("seller_id shelter_id").populate([{ path: "seller_id", select: "user_id" }, { path: "shelter_id", select: "user_id" }]).lean<Pick<ListingRow, "seller_id" | "shelter_id">>() : null,
  ]);
  const owner = listing?.seller_id ?? listing?.shelter_id;
  return { reserved: Boolean(reserved), mine: Boolean(mine), own: Boolean(owner && String(owner.user_id) === userId) };
}

/** Reported problems, and payments on hold for too long. */
export async function dealsToDecide() {
  const now = new Date();
  const deals = await Deal.find({ $or: [{ status: "disputed" }, { status: "held", hold_until: { $lte: now } }] })
    .sort({ updated_at: 1 }).limit(MAX_DEALS)
    .populate([{ path: "buyer_id", select: "full_name email" }, { path: "owner_user_id", select: "full_name email" }])
    .lean<(DealRow & { buyer_id: Person | null; owner_user_id: Person | null })[]>();
  return deals.map((deal) => ({
    id: String(deal._id), title: deal.title.en, deposit: deal.deposit, payout: deal.payout,
    problem: deal.problem, reply: deal.owner_reply, remedy: deal.remedy ?? null, atHome: Boolean(deal.guarantee_until), rest: deal.price - deal.deposit, overdue: isOverdue(stateOf(deal), now), buyer: contact(deal.buyer_id), owner: contact(deal.owner_user_id),
  }));
}

interface Person { full_name?: string; email?: string }
const contact = (person: Person | null) => [person?.full_name, person?.email].filter(Boolean).join(", ") || "Deleted account";
