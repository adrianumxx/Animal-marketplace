import { mailReady, sendMail } from "@/lib/mail";
import { Deal, Inquiry, Review, SellerProfile, ShelterProfile, User, VetProfile } from "@/lib/models";
import { createNotification } from "@/lib/notifications";
import {
  averageRating, dealAllowsReview, openTargets, reviewStatus, splitTarget, TARGET_KEYS, targetKey, type ReviewStatus, type ReviewTarget, type TargetKey,
} from "@/lib/review-rules";
import { getTranslations } from "next-intl/server";
import { after } from "next/server";

interface ReviewText { rating: number; title: string; body: string }
interface Author { userId: string; role: string }
interface DealRow { buyer_id: unknown; seller_id: unknown; shelter_id: unknown; status: string; problem: string | null; title: { en?: string } }
type Row = Record<string, unknown>;

const DUPLICATE_KEY = 11000;
const MAX_ROWS = 100;
const REVIEWS_PATH = "/reviews";
/** Reviews from before moderation have no status, and they count as published. */
export const PUBLISHED = { status: { $nin: ["pending", "rejected"] satisfies ReviewStatus[] } };
const CLOSED_DEALS = { status: { $in: ["completed", "refunded"] } };

/** An expected refusal, with the HTTP status the API should answer. */
export class ReviewError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ReviewError";
  }
}

// These models share find/update/lean, but their union has no common call signature.
const PROFILES = {
  seller_id: { Model: SellerProfile, owner: "user_id", names: ["business_name"], rating: "rating", count: "review_count" },
  shelter_id: { Model: ShelterProfile as typeof SellerProfile, owner: "user_id", names: ["organization_name"], rating: "rating", count: "review_count" },
  vet_id: { Model: VetProfile as unknown as typeof SellerProfile, owner: "user_id", names: ["clinic_name", "business_name"], rating: "rating", count: "review_count" },
  client_id: { Model: User as unknown as typeof SellerProfile, owner: "_id", names: ["full_name"], rating: "client_rating", count: "client_review_count" },
} as const;

async function loadTarget(target: ReviewTarget) {
  const { key, id } = splitTarget(target);
  const { Model, owner, names } = PROFILES[key];
  const row = await Model.findById(id).lean<Row>();
  return row && { key, id, ownerId: String(row[owner]), name: String(names.map((field) => row[field]).find(Boolean) ?? ""), listed: key !== "vet_id" || row.verification_status === "verified" };
}

/** What shows that these two people really dealt with each other. */
async function isProven(userId: string, { key, id }: { key: TargetKey; id: string }): Promise<boolean> {
  if (key === "vet_id") return Boolean(await Inquiry.exists({ vet_id: id, buyer_user_id: userId, visit_at: { $ne: null } }));
  const side = key === "client_id" ? { owner_user_id: userId, buyer_id: id } : { buyer_id: userId, [key]: id };
  const deals = await Deal.find({ ...side, ...CLOSED_DEALS }).select("status problem").lean<DealRow[]>();
  if (deals.some(dealAllowsReview)) return true;
  if (key !== "client_id") return false;
  const vet = await VetProfile.findOne({ user_id: userId }).select("_id").lean<Row>();
  return Boolean(vet && (await Inquiry.exists({ vet_id: vet._id, buyer_user_id: id, visit_at: { $ne: null } })));
}

/** Always recalculated from the reviews, so a removed review also leaves the average. */
export async function refreshRating(target: ReviewTarget): Promise<void> {
  const { key, id } = splitTarget(target);
  const { Model, rating, count } = PROFILES[key];
  const rows = await Review.find({ ...target, ...PUBLISHED }).select("rating").lean<{ rating: number }[]>();
  const result = averageRating(rows.map((row) => row.rating));
  await Model.updateOne({ _id: id }, { $set: { [rating]: result.rating, [count]: result.review_count } });
}

const tellReviewed = (userId: string) => createNotification({ userId, type: "system", title: "You received a new review", link: REVIEWS_PATH });

export async function createReview(author: Author, target: ReviewTarget, text: ReviewText): Promise<ReviewStatus> {
  const profile = await loadTarget(target);
  if (!profile?.listed) throw new ReviewError("Profile not found", 404);
  if (profile.ownerId === author.userId) throw new ReviewError("You cannot review yourself", 403);
  const proven = await isProven(author.userId, profile);
  const status = author.role === "admin" && !proven ? null : reviewStatus(profile.key, proven);
  if (!status) throw new ReviewError("Reviews open after a completed purchase, adoption or visit", 403);
  try {
    if (await Review.exists({ reviewer_id: author.userId, ...target })) throw new ReviewError("You already left a review here", 409);
    await Review.create({ reviewer_id: author.userId, ...target, rating: text.rating, title: text.title || null, body: text.body || null, status, verified: proven });
  } catch (error) {
    if ((error as { code?: number }).code === DUPLICATE_KEY) throw new ReviewError("You already left a review here", 409);
    throw error;
  }
  if (status === "published") await Promise.all([refreshRating(target), tellReviewed(profile.ownerId)]);
  return status;
}

const targetOfRow = (row: Row): ReviewTarget | null => {
  const key = TARGET_KEYS.find((name) => row[name]);
  return key ? ({ [key]: String(row[key]) } as ReviewTarget) : null;
};

export async function reviewedBy(userId: string): Promise<Set<string>> {
  const rows = await Review.find({ reviewer_id: userId }).select(TARGET_KEYS.join(" ")).lean<Row[]>();
  return new Set(rows.map(targetOfRow).filter((target) => target !== null).map(targetKey));
}

/** The person on the other side of a deal. */
export function dealTarget(deal: { buyer_id: unknown; seller_id: unknown; shelter_id: unknown }, viewer: "buyer" | "owner"): ReviewTarget {
  if (viewer === "owner") return { client_id: String(deal.buyer_id) };
  return deal.seller_id ? { seller_id: String(deal.seller_id) } : { shelter_id: String(deal.shelter_id) };
}

/** Worked out from the deals and visits themselves, so nobody loses the chance if a message is missed. */
async function reviewsToWrite(userId: string) {
  const vet = await VetProfile.findOne({ user_id: userId }).select("_id").lean<Row>();
  const recent = { sort: { created_at: -1 as const }, limit: MAX_ROWS };
  const [bought, sold, visits, patients, reviewed] = await Promise.all([
    Deal.find({ buyer_id: userId, ...CLOSED_DEALS }, null, recent).lean<DealRow[]>(),
    Deal.find({ owner_user_id: userId, ...CLOSED_DEALS }, null, recent).lean<DealRow[]>(),
    Inquiry.find({ buyer_user_id: userId, vet_id: { $ne: null }, visit_at: { $ne: null } }, null, recent).lean<Row[]>(),
    vet ? Inquiry.find({ vet_id: vet._id, buyer_user_id: { $ne: null }, visit_at: { $ne: null } }, null, recent).lean<Row[]>() : [],
    reviewedBy(userId),
  ]);
  const fromDeals = (deals: DealRow[], viewer: "buyer" | "owner") => deals.filter(dealAllowsReview).map((deal) => ({ target: dealTarget(deal, viewer), title: deal.title.en ?? "" }));
  const open = openTargets([
    ...fromDeals(bought, "buyer"), ...fromDeals(sold, "owner"),
    ...visits.map((row) => ({ target: { vet_id: String(row.vet_id) }, title: "" })),
    ...patients.map((row) => ({ target: { client_id: String(row.buyer_user_id) }, title: "" })),
  ], reviewed);
  const named = await Promise.all(open.map(async (item) => ({ ...item, name: (await loadTarget(item.target))?.name ?? null })));
  return named.filter((item) => item.name !== null); // deleted accounts
}

export async function reviewsFor(filter: Row) {
  const rows = await Review.find({ ...filter, ...PUBLISHED }).sort({ created_at: -1 }).limit(MAX_ROWS).populate({ path: "reviewer_id", select: "full_name" }).lean<Row[]>();
  return rows.map((row) => ({
    id: String(row._id), rating: Number(row.rating ?? 0), title: String(row.title ?? ""), body: String(row.body ?? ""),
    reviewer: { full_name: (row.reviewer_id as { full_name?: string } | null)?.full_name ?? "PawTrust member" },
    // Unknown on reviews written before this was recorded.
    verified: typeof row.verified === "boolean" ? row.verified : null,
    created_at: row.created_at as string,
  }));
}

export async function targetsOwnedBy(userId: string): Promise<ReviewTarget[]> {
  const own = { user_id: userId };
  const [seller, shelter, vet] = await Promise.all([SellerProfile.findOne(own).select("_id"), ShelterProfile.findOne(own).select("_id"), VetProfile.findOne(own).select("_id")]);
  return [
    { client_id: userId }, ...(seller ? [{ seller_id: String(seller._id) }] : []),
    ...(shelter ? [{ shelter_id: String(shelter._id) }] : []), ...(vet ? [{ vet_id: String(vet._id) }] : []),
  ];
}

export async function myReviews(userId: string) {
  const [to_write, received] = await Promise.all([reviewsToWrite(userId), targetsOwnedBy(userId).then((targets) => reviewsFor({ $or: targets }))]);
  return { to_write, received };
}

/** Tells one person, in the app and by email, that they can review the other. */
async function invite(userId: string, name: string): Promise<void> {
  await createNotification({ userId, type: "system", title: `How did it go with ${name}? Leave a review`, link: REVIEWS_PATH });
  if (!mailReady()) return;
  const user = await User.findById(userId).select("email locale").lean<{ email: string; locale?: string }>();
  if (!user) return;
  const locale = user.locale ?? "en";
  const t = await getTranslations({ locale, namespace: "mail" });
  const link = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/${locale}${REVIEWS_PATH}`;
  await sendMail({ to: user.email, subject: t("reviewSubject", { name }), text: t("reviewText", { name, link }) });
}

/** Invites both sides. It runs after the answer, so a slow email never blocks or undoes the deal. */
export function inviteBoth(provider: ReviewTarget, clientId: string): void {
  after(async () => {
    const [business, client] = await Promise.all([loadTarget(provider), loadTarget({ client_id: clientId })]);
    if (!business || !client) return;
    const reviewed = await Promise.all([reviewedBy(clientId), reviewedBy(business.ownerId)]);
    const results = await Promise.allSettled([
      reviewed[0].has(targetKey(provider)) ? null : invite(clientId, business.name),
      reviewed[1].has(targetKey({ client_id: clientId })) ? null : invite(business.ownerId, client.name || "your client"),
    ]);
    results.forEach((result) => { if (result.status === "rejected") console.error("Review invitation failed", result.reason); });
  });
}

/** The clinic confirms that a client who wrote to it came to the visit. This is the proof for both reviews. */
export async function confirmVisit(inquiryId: string, userId: string): Promise<void> {
  const vet = await VetProfile.findOne({ user_id: userId, verification_status: "verified" }).select("_id").lean<Row>();
  const inquiry = vet && (await Inquiry.findOneAndUpdate(
    { _id: inquiryId, vet_id: vet._id, buyer_user_id: { $nin: [null, userId] }, visit_at: null }, { $set: { visit_at: new Date() } }
  ).lean<Row>());
  if (!vet || !inquiry) throw new ReviewError("This visit cannot be confirmed", 409);
  const target = { vet_id: String(vet._id) };
  // A review that was waiting for an admin now has its proof.
  await Review.updateOne({ reviewer_id: inquiry.buyer_user_id, ...target, status: { $ne: "rejected" } }, { $set: { verified: true, status: "published" } });
  await refreshRating(target);
  inviteBoth(target, String(inquiry.buyer_user_id));
}

export async function pendingReviews(limit: number) {
  return Review.find({ status: "pending" }).sort({ created_at: 1 }).limit(limit)
    .populate([{ path: "vet_id", select: "business_name clinic_name" }, { path: "reviewer_id", select: "full_name email" }]).lean<Row[]>();
}

export async function decideReview(id: string, approved: boolean) {
  const review = await Review.findOneAndUpdate({ _id: id, status: "pending" }, { $set: { status: approved ? "published" : "rejected" } }, { returnDocument: "after" }).lean<Row>();
  const target = review && targetOfRow(review);
  if (!review || !target) return null;
  await createNotification({ userId: String(review.reviewer_id), type: "system", title: approved ? "Your review is published" : "Your review was not published", link: REVIEWS_PATH });
  if (approved) {
    await refreshRating(target);
    const profile = await loadTarget(target);
    if (profile) await tellReviewed(profile.ownerId);
  }
  return review;
}

/** Removes the reviews written by a person or about them, and corrects the averages of everyone else. */
export async function deleteReviewsOf(userId: string, owned: ReviewTarget[]): Promise<void> {
  const written = await Review.find({ reviewer_id: userId }).lean<Row[]>();
  await Review.deleteMany({ $or: [{ reviewer_id: userId }, ...owned] });
  await Promise.all(written.map(targetOfRow).filter((target) => target !== null).map(refreshRating));
}

/** What an owner may see about a client before accepting them. */
export async function clientRatings(ids: unknown[]): Promise<Map<string, { rating: number; count: number }>> {
  const rows = await User.find({ _id: { $in: ids } }).select("client_rating client_review_count").lean<{ _id: unknown; client_rating?: number; client_review_count?: number }[]>();
  return new Map(rows.map((row) => [String(row._id), { rating: row.client_rating ?? 0, count: row.client_review_count ?? 0 }]));
}
