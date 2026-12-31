// Pure rules for listings: no database or framework imports, so they can be unit tested.

const IMAGE_HOSTS = ["res.cloudinary.com", "images.unsplash.com"];
const SUPABASE_HOST_SUFFIX = ".supabase.co";
const MAX_PAGE_SIZE = 50;
const DEFAULT_PAGE_SIZE = 20;

/** Fields a buyer relies on: changing one sends a live listing back to review. */
const REVIEWED_FIELDS = [
  "title", "description", "images", "breed_id", "gender", "age_weeks", "microchip_number", "passport_number",
  "vaccinated", "dewormed", "vet_checked", "pedigree", "pedigree_organization",
];

const LOCALES = ["en", "fr", "nl"] as const;
type LocalizedText = Record<(typeof LOCALES)[number], string>;

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parsePositiveInt(value: string | null, fallback = 0): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function parsePageSize(value: string | null): number {
  return Math.min(MAX_PAGE_SIZE, parsePositiveInt(value, DEFAULT_PAGE_SIZE));
}

/** Only hosts that next/image is configured to load; any other URL would crash the listing page. */
export function isAllowedImageUrl(value: string): boolean {
  try {
    const { protocol, hostname } = new URL(value);
    return protocol === "https:" && (IMAGE_HOSTS.includes(hostname) || hostname.endsWith(SUPABASE_HOST_SUFFIX));
  } catch {
    return false;
  }
}

/** Apply only the languages present in the request, keeping the stored text for the others. */
export function mergeLocalized(
  current: Partial<LocalizedText> | null | undefined,
  body: Record<string, unknown>,
  field: string
): LocalizedText | null {
  if (!LOCALES.some((locale) => typeof body[`${field}_${locale}`] === "string")) return null;
  const pick = (locale: (typeof LOCALES)[number]) => {
    const next = body[`${field}_${locale}`];
    return typeof next === "string" ? next : current?.[locale] ?? "";
  };
  return { en: pick("en"), fr: pick("fr"), nl: pick("nl") };
}

/** Owners can never publish directly, and editing a live listing requires a new review. */
export function nextListingStatus(
  current: string,
  requested: string | undefined,
  changedFields: string[]
): string {
  if (requested) return requested === "active" ? "pending_review" : requested;
  const needsReview = current === "active" && changedFields.some((field) => REVIEWED_FIELDS.includes(field));
  return needsReview ? "pending_review" : current;
}

export interface SearchableListing {
  speciesSlug: string;
  priceCents: number;
  type: string;
  city: string;
  country: string;
  ageWeeks: number | null;
  pedigree: boolean;
  verified: boolean;
  guarantee?: boolean;
  text: string;
}

/** Saved-search prices are in cents, the same unit the listings API receives. */
export function matchesSavedSearch(params: Record<string, string>, listing: SearchableListing): boolean {
  const includes = (haystack: string, needle: string) => haystack.toLowerCase().includes(needle.toLowerCase());
  const minPrice = parsePositiveInt(params.min_price ?? null);
  const maxPrice = parsePositiveInt(params.max_price ?? null);
  const minAge = parsePositiveInt(params.min_age ?? null);
  const maxAge = parsePositiveInt(params.max_age ?? null);

  if (params.species && params.species !== listing.speciesSlug) return false;
  if (params.type && params.type !== listing.type) return false;
  if (minPrice && listing.priceCents < minPrice) return false;
  if (maxPrice && listing.priceCents > maxPrice) return false;
  if (minAge && (listing.ageWeeks ?? 0) < minAge) return false;
  if (maxAge && (listing.ageWeeks === null || listing.ageWeeks > maxAge)) return false;
  if (params.pedigree === "true" && !listing.pedigree) return false;
  if (params.guarantee === "true" && !listing.guarantee) return false;
  if (params.verified === "true" && !listing.verified) return false;
  if (params.location && !includes(listing.city, params.location) && listing.country !== params.location.toUpperCase()) return false;
  return !params.search || includes(`${listing.text} ${listing.city}`, params.search);
}
