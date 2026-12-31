import { SellerProfile, ShelterProfile, VetProfile } from "@/lib/models";

export const CONVERSATION_POPULATE = [
  {
    path: "listing_id",
    select: "title seller_id shelter_id",
    populate: [
      { path: "seller_id", model: SellerProfile, select: "business_name" },
      { path: "shelter_id", model: ShelterProfile, select: "organization_name" },
    ],
  },
  { path: "seller_id", model: SellerProfile, select: "business_name" },
  { path: "shelter_id", model: ShelterProfile, select: "organization_name" },
  { path: "vet_id", model: VetProfile, select: "business_name clinic_name" },
];

interface ProfileRef { business_name?: string; clinic_name?: string; organization_name?: string }
interface Participants { seller_id?: unknown; shelter_id?: unknown; vet_id?: unknown; listing_id?: unknown }

/** Name of the seller, shelter or vet on a conversation loaded with CONVERSATION_POPULATE. */
export function providerName(inquiry: Participants): string {
  const listing = (inquiry.listing_id ?? {}) as Participants;
  const refs = [listing.seller_id, listing.shelter_id, inquiry.seller_id, inquiry.shelter_id, inquiry.vet_id];
  const profile = refs.find(Boolean) as ProfileRef | undefined;
  return profile?.organization_name ?? profile?.clinic_name ?? profile?.business_name ?? "PawTrust member";
}
