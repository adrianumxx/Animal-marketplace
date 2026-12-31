import { matchesSavedSearch } from "@/lib/listing-rules";
import { connectDB } from "@/lib/mongodb";
import { toApiParams } from "@/lib/search-params";
import { Notification, SavedSearch, Listing } from "@/lib/models";

interface NotifyInput {
  userId: string;
  type: "inquiry" | "saved_search" | "verification" | "system";
  title: string;
  body?: string;
  link?: string;
}

const hasResend = () => Boolean(process.env.RESEND_API_KEY && !process.env.RESEND_API_KEY.includes("placeholder"));

export async function createNotification(input: NotifyInput) {
  await connectDB();
  await Notification.create({
    user_id: input.userId,
    type: input.type,
    title: input.title,
    body: input.body ?? null,
    link: input.link ?? null,
  });
  // Email delivery is wired behind a real Resend key (placeholder = in-app only for now).
  if (hasResend()) {
    // TODO billing/email sprint: send via Resend
  }
}

/**
 * Fire saved-search alerts when a listing becomes active.
 * Uses the same filters as the search page.
 */
export async function notifyMatchingSavedSearches(listingId: string) {
  await connectDB();
  const listing = await Listing.findById(listingId).populate([
    { path: "species_id", select: "slug" },
    { path: "breed_id", select: "name" },
    { path: "seller_id", select: "verification_status" },
    { path: "shelter_id", select: "verification_status" },
  ]).lean<Record<string, unknown>>();
  if (!listing) return;

  const text = (value: unknown) => Object.values((value ?? {}) as Record<string, string>).join(" ");
  const owner = (listing.seller_id ?? listing.shelter_id) as { verification_status?: string } | null;
  const candidate = {
    speciesSlug: (listing.species_id as { slug?: string } | null)?.slug ?? "",
    priceCents: Number(listing.price ?? 0),
    type: String(listing.listing_type ?? "sale"),
    city: String(listing.location_city ?? ""),
    country: String(listing.location_country ?? ""),
    ageWeeks: typeof listing.age_weeks === "number" ? listing.age_weeks : null,
    pedigree: Boolean(listing.pedigree),
    guarantee: Boolean(listing.health_guarantee),
    verified: owner?.verification_status === "verified",
    text: [text(listing.title), text(listing.description), text((listing.breed_id as { name?: unknown } | null)?.name)].join(" "),
  };

  const searches = await SavedSearch.find({ alert: true }).lean();
  for (const s of searches) {
    if (!matchesSavedSearch(toApiParams((s.params ?? {}) as Record<string, string>), candidate)) continue;
    await createNotification({
      userId: String(s.user_id),
      type: "saved_search",
      title: `New match for "${s.name}"`,
      body: "A new listing matches your saved search.",
      link: `/listings/${String(listing._id)}`,
    });
  }
}
