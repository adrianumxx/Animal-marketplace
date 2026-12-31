import { connectDB } from "@/lib/mongodb";
import { Listing, Purchase, SellerProfile, VetProfile } from "@/lib/models";
import { chargesMode } from "@/lib/payments";
import { extendFrom, FEATURE_OFFERS, featureOffer, VET_SUBSCRIPTION } from "@/lib/promotion-rules";

const SWEEP_MS = 60_000;
let sweptAt = 0;

export class PromotionError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "PromotionError";
  }
}

/** Paid placement ends on time. At most once a minute, because every public page asks. */
export async function endOldPromotions(): Promise<void> {
  const now = Date.now();
  if (now - sweptAt < SWEEP_MS) return;
  sweptAt = now;
  await Listing.updateMany({ is_featured: true, featured_until: { $not: { $gt: new Date(now) } } }, { $set: { is_featured: false } });
}

/** Without a way to pay, no clinic can be asked to: every approved one stays listed. */
export function listedVets(): Record<string, unknown> {
  const approved = { verification_status: "verified" };
  if (chargesMode() === "off") return approved;
  return { ...approved, $or: [{ subscription_until: null }, { subscription_until: { $gt: new Date() } }] };
}

export async function getOffers(userId: string) {
  await connectDB();
  const vet = await VetProfile.findOne({ user_id: userId }).select("subscription_until").lean<{ subscription_until?: Date | null }>();
  return { enabled: chargesMode() !== "off", features: FEATURE_OFFERS, vet: vet ? { ...VET_SUBSCRIPTION, until: vet.subscription_until ?? null } : null };
}

const record = (user_id: string, kind: "feature" | "vet_subscription", amount: number, listing_id: string | null) =>
  Purchase.create({ user_id, kind, amount, listing_id, payment_mode: "test" });

export async function featureListing(userId: string, listingId: string, days: number): Promise<Date> {
  await connectDB();
  const offer = featureOffer(days);
  if (!offer) throw new PromotionError("Choose one of the available periods", 400);
  const seller = await SellerProfile.findOne({ user_id: userId }).select("_id").lean<{ _id: unknown }>();
  const own = seller && { _id: listingId, seller_id: seller._id, status: "active" };
  const listing = own && await Listing.findOne(own).select("featured_until").lean<{ featured_until?: Date | null }>();
  if (!own || !listing) throw new PromotionError("Only your live listings can be promoted", 404);

  const before = listing.featured_until ?? null;
  const until = extendFrom(before, days, new Date());
  // Matching the old date makes a double click buy one period, not two.
  const updated = await Listing.updateOne({ ...own, featured_until: before }, { $set: { is_featured: true, featured_until: until } });
  if (updated.modifiedCount !== 1) throw new PromotionError("Already updated. Reload the page.", 409);
  await record(userId, "feature", offer.price, listingId);
  return until;
}

export async function renewVet(userId: string): Promise<Date> {
  await connectDB();
  const vet = await VetProfile.findOne({ user_id: userId, verification_status: "verified" }).select("subscription_until").lean<{ _id: unknown; subscription_until?: Date | null }>();
  if (!vet) throw new PromotionError("Your clinic must be approved first", 403);
  const before = vet.subscription_until ?? null;
  const until = extendFrom(before, VET_SUBSCRIPTION.days, new Date());
  const updated = await VetProfile.updateOne({ _id: vet._id, subscription_until: before }, { $set: { subscription_until: until } });
  if (updated.modifiedCount !== 1) throw new PromotionError("Already updated. Reload the page.", 409);
  await record(userId, "vet_subscription", VET_SUBSCRIPTION.price, null);
  return until;
}
