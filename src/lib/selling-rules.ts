// Belgium: dogs and cats may be advertised by recognised breeders; private ads need a recognised specialised site.
const RESTRICTED_SPECIES = ["dogs", "cats"];
const RESTRICTED_COUNTRY = "BE";

interface AdContext { listingCountry: string; sellerCountry: string; species: string; approvalNumber: string | null; privateAdsAllowed: boolean }

export function needsApprovalNumber({ listingCountry, sellerCountry, species, approvalNumber, privateAdsAllowed }: AdContext): boolean {
  if (privateAdsAllowed || !RESTRICTED_SPECIES.includes(species)) return false;
  const belgian = [listingCountry, sellerCountry].some((country) => country.toUpperCase() === RESTRICTED_COUNTRY);
  return belgian && !approvalNumber?.trim();
}
