import { SellerProfile, ShelterProfile, VetProfile, Listing, ListingDocument } from "@/lib/models";
import { createNotification, notifyMatchingSavedSearches } from "@/lib/notifications";

export const MODERATION_TARGETS = ["seller", "shelter", "vet", "listing", "document"] as const;
export type ModerationTarget = (typeof MODERATION_TARGETS)[number];
export type ModerationAction = "approve" | "reject";
type Row = Record<string, unknown>;

const QUEUE_LIMIT = 50;
const PROFILE_TARGETS = {
  seller: { model: SellerProfile, label: "seller", link: "/dashboard" },
  shelter: { model: ShelterProfile, label: "shelter", link: "/dashboard/shelter" },
  vet: { model: VetProfile, label: "vet", link: "/dashboard/vet" },
} as const;
type ProfileTarget = keyof typeof PROFILE_TARGETS;

const withId = (rows: unknown[]) => (rows as Row[]).map((row): Row & { id: string } => ({ ...row, id: String(row._id) }));
const isProfileTarget = (target: ModerationTarget): target is ProfileTarget => target in PROFILE_TARGETS;

export async function getModerationQueue() {
  const profiles = { verification_status: { $in: ["pending", "rejected"] } };
  const owner = [
    { path: "seller_id", select: "business_name verification_status" },
    { path: "shelter_id", select: "organization_name verification_status" },
  ];
  const [sellers, shelters, vets, listings, documents] = await Promise.all([
    SellerProfile.find(profiles).sort({ created_at: -1 }).limit(QUEUE_LIMIT).lean(),
    ShelterProfile.find(profiles).sort({ created_at: -1 }).limit(QUEUE_LIMIT).lean(),
    VetProfile.find(profiles).sort({ created_at: -1 }).limit(QUEUE_LIMIT).lean(),
    Listing.find({ status: "pending_review" }).sort({ created_at: -1 }).limit(QUEUE_LIMIT).populate(owner).lean(),
    ListingDocument.find({ verified: false, confidence: null }).sort({ created_at: -1 }).limit(QUEUE_LIMIT)
      .populate({ path: "seller_id", select: "business_name" }).lean(),
  ]);
  return {
    sellers: withId(sellers), shelters: withId(shelters), vets: withId(vets),
    listings: withId(listings), documents: withId(documents),
  };
}

async function moderateProfile(target: ProfileTarget, id: string, approved: boolean, notes: string) {
  const { model, label, link } = PROFILE_TARGETS[target];
  const update = {
    verification_status: approved ? "verified" : "rejected",
    ...(target === "seller" ? { verification_notes: notes || null, verified_at: approved ? new Date() : null } : {}),
  };
  // The three models share these fields, but their union has no common call signature.
  const doc = await (model as typeof SellerProfile).findByIdAndUpdate(id, update, { returnDocument: "after" }).lean<Row>();
  if (doc?.user_id) {
    await createNotification({
      userId: String(doc.user_id),
      type: "verification",
      title: approved ? `Your ${label} profile is verified` : `Your ${label} profile was not approved`,
      body: approved ? "Your profile is now public." : "Check your profile details and contact support to be reviewed again.",
      link,
    });
  }
  return doc;
}

async function listingOwnerUserId(listing: Row): Promise<string | null> {
  const profile = listing.seller_id
    ? await SellerProfile.findById(listing.seller_id).select("user_id").lean<Row>()
    : await ShelterProfile.findById(listing.shelter_id).select("user_id").lean<Row>();
  return profile?.user_id ? String(profile.user_id) : null;
}

async function moderateListing(id: string, approved: boolean, notes: string) {
  const doc = await Listing.findByIdAndUpdate(
    id,
    { status: approved ? "active" : "draft", published_at: approved ? new Date() : null },
    { returnDocument: "after" }
  ).lean<Row>();
  if (!doc) return null;
  const userId = await listingOwnerUserId(doc);
  if (userId) {
    await createNotification({
      userId,
      type: "verification",
      title: approved ? "Your listing is live" : "Your listing needs changes",
      body: approved ? undefined : notes || "It is back in your drafts. Update it and send it again.",
      link: approved ? `/listings/${id}` : doc.shelter_id ? "/dashboard/shelter" : "/dashboard",
    });
  }
  if (approved) await notifyMatchingSavedSearches(id);
  return doc;
}

async function moderateDocument(id: string, approved: boolean, notes: string) {
  const doc = await ListingDocument.findByIdAndUpdate(
    id,
    { verified: approved, confidence: approved ? 100 : 0, ai_notes: notes || (approved ? "Approved by admin" : "Rejected by admin") },
    { returnDocument: "after" }
  ).lean<Row>();
  if (doc?.listing_id) {
    await Listing.updateOne(
      { _id: doc.listing_id, "documents.id": id },
      { $set: { "documents.$.verified": approved, "documents.$.status": approved ? "verified" : "rejected" } }
    );
  }
  return doc;
}

export async function moderate(target: ModerationTarget, id: string, action: ModerationAction, notes: string) {
  const approved = action === "approve";
  if (isProfileTarget(target)) return moderateProfile(target, id, approved, notes);
  if (target === "listing") return moderateListing(id, approved, notes);
  return moderateDocument(id, approved, notes);
}
