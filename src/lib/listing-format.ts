import { z } from "zod";
import { isAllowedImageUrl } from "@/lib/listing-rules";
import { safeDealMode } from "@/lib/payments";

export const MAX_LISTING_IMAGES = 12;
export const listingImageSchema = z.object({
  url: z.string().max(500).refine(isAllowedImageUrl, "Unsupported image address"),
  is_primary: z.boolean().optional(),
});

/** What a card needs. Chip and passport numbers stay with the owner. */
export const PUBLIC_LISTING_SUMMARY = "listing_type title price location_city location_country images status breed_id seller_id shelter_id species_id";

export const LISTING_POPULATE = [{ path: "species_id" }, { path: "breed_id" }, { path: "seller_id" }, { path: "shelter_id" }];

type JsonRecord = Record<string, unknown>;

function localized(value: unknown, fallback: string) {
  return (value as Record<string, string> | null | undefined) ?? { en: fallback, fr: fallback, nl: fallback };
}

/** Only documents approved by an admin are public. */
export function verifiedDocuments(value: unknown) {
  return Array.isArray(value) ? value.filter((doc) => doc?.verified === true) : [];
}

/** The guarantee needs the payment on hold, so it is never promised while Safe Deal is off. */
export const offersGuarantee = (row: JsonRecord) => Boolean(row.health_guarantee) && safeDealMode() !== "off";

/** Chip numbers can be copied into fake adverts, so only the owner receives them. */
export function formatListing(row: JsonRecord, { forOwner = false } = {}) {
  const species = (row.species_id as JsonRecord) ?? {};
  const breed = (row.breed_id as JsonRecord) ?? {};
  const shelter = (row.shelter_id as JsonRecord) ?? {};
  const isShelterListing = Boolean(shelter._id);
  const seller: JsonRecord = isShelterListing
    ? { ...shelter, business_name: shelter.organization_name }
    : (row.seller_id as JsonRecord) ?? {};
  const speciesSlug = String(species.slug ?? "");

  // Explicit fields only: spreading the row would publish the owner's private profile data.
  return {
    _id: String(row._id ?? ""),
    id: String(row._id ?? ""),
    seller_id: isShelterListing ? null : String(seller._id ?? row.seller_id ?? ""),
    shelter_id: isShelterListing ? String(shelter._id) : null,
    listing_type: row.listing_type === "adoption" ? "adoption" : "sale",
    status: row.status,
    price: row.price,
    price_negotiable: Boolean(row.price_negotiable),
    gender: row.gender ?? null,
    age_weeks: row.age_weeks ?? null,
    color: row.color ?? null,
    microchipped: Boolean(row.microchip_number),
    ...(forOwner ? { microchip_number: row.microchip_number ?? null, featured_until: row.featured_until ?? null } : {}),
    vaccinated: Boolean(row.vaccinated),
    dewormed: Boolean(row.dewormed),
    vet_checked: Boolean(row.vet_checked),
    pedigree: Boolean(row.pedigree),
    pedigree_organization: row.pedigree_organization ?? null,
    ready_date: row.ready_date ?? null,
    health_guarantee: offersGuarantee(row),
    location_city: row.location_city ?? null,
    location_country: row.location_country,
    is_featured: Boolean(row.is_featured),
    view_count: Number(row.view_count ?? 0),
    inquiry_count: Number(row.inquiry_count ?? 0),
    created_at: row.created_at,
    title: row.title ?? { en: "", fr: "", nl: "" },
    description: row.description ?? { en: "", fr: "", nl: "" },
    images: row.images ?? [],
    documents: verifiedDocuments(row.documents),
    species: { id: String(species._id ?? ""), slug: species.slug, name: localized(species.name, speciesSlug) },
    breed: breed._id
      ? {
          id: String(breed._id),
          name: breed.name,
          size: breed.size,
          energy_level: breed.energy_level,
          good_with_kids: breed.good_with_kids,
          good_with_other_pets: breed.good_with_other_pets,
        }
      : null,
    seller: {
      id: String(seller._id ?? row.seller_id ?? ""),
      business_name: seller.business_name,
      slug: seller.slug,
      verification_status: seller.verification_status,
      rating: Number(seller.rating ?? 0),
      review_count: seller.review_count ?? 0,
      location_city: seller.location_city,
      location_country: seller.location_country,
      badge_level: seller.badge_level,
      response_time_hours: seller.response_time_hours,
      response_rate: seller.response_rate,
      total_sales: seller.total_sales,
      years_experience: seller.years_experience,
    },
  };
}
