import { SellerProfile, Species } from "@/lib/models";
import { needsApprovalNumber } from "@/lib/selling-rules";

export const APPROVAL_NEEDED = "To advertise a dog or cat in Belgium, add your breeder approval number to your profile. You can still save a draft.";

/** Turn on only after PawTrust is officially recognised as a specialised medium. */
const privateAdsAllowed = () => process.env.BE_PRIVATE_DOG_CAT_ADS === "allowed";

export async function isAdBlocked(ad: { sellerId: unknown; speciesId: unknown; country: string }): Promise<boolean> {
  if (!ad.sellerId) return false; // shelters rehome animals, they do not sell them
  const [seller, species] = await Promise.all([
    SellerProfile.findById(ad.sellerId).select("location_country approval_number").lean<{ location_country?: string; approval_number?: string | null }>(),
    Species.findById(ad.speciesId).select("slug").lean<{ slug: string }>(),
  ]);
  return needsApprovalNumber({
    listingCountry: ad.country, sellerCountry: seller?.location_country ?? "BE", species: species?.slug ?? "",
    approvalNumber: seller?.approval_number ?? null, privateAdsAllowed: privateAdsAllowed(),
  });
}
