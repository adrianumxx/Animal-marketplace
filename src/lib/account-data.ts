import { deleteFilesOf } from "@/lib/files";
import {
  BuyerNote, Deal, Donation, Favorite, Inquiry, Listing, ListingDocument, Message, Notification, Purchase, RecentlyViewed, Review, SavedSearch,
  SellerProfile, ShelterProfile, User, VetProfile,
} from "@/lib/models";
import { deleteReviewsOf, targetsOwnedBy } from "@/lib/reviews";

interface ProfileIds { seller: unknown; shelter: unknown; vet: unknown }

async function profileIds(userId: string): Promise<ProfileIds> {
  const own = { user_id: userId };
  const [seller, shelter, vet] = await Promise.all([SellerProfile.findOne(own).select("_id"), ShelterProfile.findOne(own).select("_id"), VetProfile.findOne(own).select("_id")]);
  return { seller: seller?._id ?? null, shelter: shelter?._id ?? null, vet: vet?._id ?? null };
}

/** An empty id must match nothing: { seller_id: null } would match every shelter's animal. */
function owned({ seller, shelter }: ProfileIds) {
  const either = [...(seller ? [{ seller_id: seller }] : []), ...(shelter ? [{ shelter_id: shelter }] : [])];
  return either.length ? { $or: either } : { _id: null };
}

export const hasOpenDeals = async (userId: string) => Boolean(await Deal.exists({ open: true, $or: [{ buyer_id: userId }, { owner_user_id: userId }] }));

export async function exportAccount(userId: string) {
  const ids = await profileIds(userId);
  const own = { user_id: userId };
  const [user, seller, shelter, vet, listings, documents, favorites, viewed, searches, requests, messages, reviews, deals, purchases, notifications, notes, donations] = await Promise.all([
    User.findById(userId).lean(), SellerProfile.findOne(own).lean(), ShelterProfile.findOne(own).lean(), VetProfile.findOne(own).lean(),
    Listing.find(owned(ids)).lean(), ids.seller ? ListingDocument.find({ seller_id: ids.seller }).lean() : [],
    Favorite.find(own).lean(), RecentlyViewed.find(own).lean(), SavedSearch.find(own).lean(),
    Inquiry.find({ buyer_user_id: userId }).lean(), Message.find({ sender_id: userId }).lean(), Review.find({ $or: [{ reviewer_id: userId }, { client_id: userId }] }).lean(),
    Deal.find({ $or: [{ buyer_id: userId }, { owner_user_id: userId }] }).select("-events -code_attempts").lean(), Purchase.find(own).lean(),
    Notification.find(own).lean(), BuyerNote.find({ author_id: userId }).lean(), Donation.find({ donor_user_id: userId }).lean(),
  ]);
  return { exported_at: new Date(), user, seller, shelter, vet, listings, documents, favorites, viewed, searches, requests, messages, reviews, deals, purchases, notifications, notes, donations };
}

const REMOVED = "[deleted]";

/** Removes the person. Completed reservations and payments stay, without a name, for the accounts. */
export async function deleteAccount(userId: string, email: string): Promise<void> {
  const ids = await profileIds(userId);
  const own = { user_id: userId };
  const ownTargets = await targetsOwnedBy(userId);
  const listingIds = await Listing.find(owned(ids)).distinct("_id");
  // The login goes first: if a later step fails, nobody can keep using a half-deleted account.
  await User.deleteOne({ _id: userId });
  await Promise.all([
    Listing.deleteMany({ _id: { $in: listingIds } }), Favorite.deleteMany({ $or: [own, { listing_id: { $in: listingIds } }] }),
    RecentlyViewed.deleteMany({ $or: [own, { listing_id: { $in: listingIds } }] }), SavedSearch.deleteMany(own), Notification.deleteMany(own),
    ids.seller ? ListingDocument.deleteMany({ seller_id: ids.seller }) : null,
    SellerProfile.deleteOne(own), ShelterProfile.deleteOne(own), VetProfile.deleteOne(own),
    BuyerNote.deleteMany({ $or: [{ author_id: userId }, { buyer_user_id: userId }, { buyer_email: email }] }),
    Inquiry.updateMany({ $or: [{ buyer_user_id: userId }, { buyer_email: email }] }, { $set: { buyer_name: REMOVED, buyer_email: REMOVED, buyer_phone: null, message: REMOVED } }),
    Message.updateMany({ sender_id: userId }, { $set: { body: REMOVED } }),
    deleteReviewsOf(userId, ownTargets), deleteFilesOf(userId),
    Donation.updateMany({ donor_user_id: userId }, { $set: { donor_name: REMOVED, donor_email: null, message: null } }),
  ]);
}
