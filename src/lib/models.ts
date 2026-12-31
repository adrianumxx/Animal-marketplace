import { DEAL_STATUSES, REMEDIES } from "@/lib/deal-rules";
import { REVIEW_STATUSES, TARGET_KEYS } from "@/lib/review-rules";
import { Model } from "@/lib/db/model";
import { Schema } from "@/lib/db/schema";

/* ── Shared ────────────────────────────────────────────────── */
const localized = { en: { type: String, default: "" }, fr: { type: String, default: "" }, nl: { type: String, default: "" } };

/* ── User ──────────────────────────────────────────────────── */
const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password_hash: { type: String, required: true, select: false },
    full_name: { type: String, default: null },
    avatar_url: { type: String, default: null },
    // role: identity/power only. Legacy values kept until Phase 4 migration narrows to user|admin.
    role: { type: String, enum: ["buyer", "seller", "vet", "admin", "user"], default: "buyer" },
    capabilities: { type: [String], enum: ["seller", "shelter", "vet"], default: [] },
    account_status: { type: String, enum: ["active", "suspended", "banned"], default: "active" },
    // Missing on accounts created before email checks existed: those are not asked again.
    email_verified: { type: Boolean },
    // Raised to sign out every device.
    session_version: { type: Number, default: 0 },
    reset_hash: { type: String, select: false },
    reset_expires: { type: Date, select: false },
    verify_hash: { type: String, select: false },
    verify_expires: { type: Date, select: false },
    locale: { type: String, enum: ["en", "fr", "nl"], default: "en" },
    // Reviews left by sellers, shelters and vets.
    client_rating: { type: Number, default: 0 },
    client_review_count: { type: Number, default: 0 },
    preferences: {
      species: { type: [String], default: [] },
      breeds: { type: [String], default: [] },
      budget_max: { type: Number, default: null },
      locations: { type: [String], default: [] },
    },
  }
);

/* ── Species / Breed ───────────────────────────────────────── */
const speciesSchema = new Schema(
  {
    name: localized,
    slug: { type: String, required: true, unique: true },
    icon_url: { type: String, default: null },
    listing_count: { type: Number, default: 0 },
  }
);

const breedSchema = new Schema(
  {
    species_id: { type: Schema.Types.ObjectId, ref: "Species", required: true },
    name: localized,
    slug: { type: String, required: true, unique: true },
    size: { type: String, enum: ["tiny", "small", "medium", "large", "giant", null], default: null },
    energy_level: { type: String, enum: ["low", "medium", "high", "very_high", null], default: null },
    good_with_kids: { type: Boolean, default: false },
    good_with_other_pets: { type: Boolean, default: false },
    hypoallergenic: { type: Boolean, default: false },
    avg_price_min: { type: Number, default: null },
    avg_price_max: { type: Number, default: null },
  }
);

/* ── Seller profile ────────────────────────────────────────── */
const sellerProfileSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    business_name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    bio: localized,
    location_city: { type: String, default: null },
    location_country: { type: String, default: "BE" },
    approval_number: { type: String, default: null },
    enci_number: { type: String, default: null },
    // V1 role system: numeric tier (0=free,1=pro,2=elite) + breeder-profile flag.
    tier: { type: Number, enum: [0, 1, 2], default: 0 },
    has_breeder_profile: { type: Boolean, default: false },
    species_specializations: { type: [String], default: [] },
    verification_status: { type: String, enum: ["unverified", "pending", "verified", "rejected"], default: "pending" },
    verification_notes: { type: String, default: null },
    verified_at: { type: Date, default: null },
    subscription_status: { type: String, enum: ["inactive", "active", "cancelled"], default: "inactive" },
    stripe_customer_id: { type: String, default: null },
    stripe_subscription_id: { type: String, default: null },
    badge_level: { type: String, enum: ["basic", "pro", "premium"], default: "basic" },
    boosts_used: { type: Number, default: 0 },
    boosts_period_start: { type: Date, default: null },
    years_experience: { type: Number, default: 0 },
    website_url: { type: String, default: null },
    phone: { type: String, default: null },
    response_rate: { type: Number, default: 100 },
    response_time_hours: { type: Number, default: 24 },
    total_listings: { type: Number, default: 0 },
    total_sales: { type: Number, default: 0 },
    rating: { type: Number, default: 0 },
    review_count: { type: Number, default: 0 },
    cover_url: { type: String, default: null },
    avatar_url: { type: String, default: null },
    social_links: { type: Schema.Types.Mixed, default: {} },
  }
);

/* ── Vet profile ───────────────────────────────────────────── */
const vetProfileSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    business_name: { type: String, required: true },
    clinic_name: { type: String, default: null },
    slug: { type: String, required: true, unique: true },
    bio: localized,
    location_city: { type: String, default: null },
    location_country: { type: String, default: "BE" },
    license_number: { type: String, default: null },
    subscription_until: { type: Date, default: null },
    specializations: { type: [String], default: [] },
    services: { type: [String], default: [] },
    opening_hours: { type: [Schema.Types.Mixed], default: [] },
    verification_status: { type: String, enum: ["unverified", "pending", "verified", "rejected"], default: "pending" },
    accepts_new_patients: { type: Boolean, default: true },
    telemedicine: { type: Boolean, default: false },
    languages: { type: [String], default: [] },
    website_url: { type: String, default: null },
    phone: { type: String, default: null },
    avatar_url: { type: String, default: null },
    rating: { type: Number, default: 0 },
    review_count: { type: Number, default: 0 },
    // External booking: vet pastes the link of the platform they already use
    booking_url: { type: String, default: null }, // Calendly / Doctolib / Outlook Bookings / Google / Zoom / personal page
  }
);

/* ── Shelter profile ───────────────────────────────────────── */
const shelterProfileSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    organization_name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    bio: localized,
    location_city: { type: String, default: null },
    location_country: { type: String, default: "BE" },
    registration_number: { type: String, default: null },
    verification_status: { type: String, enum: ["unverified", "pending", "verified", "rejected"], default: "pending" },
    adoption_enabled: { type: Boolean, default: true },
    donation_enabled: { type: Boolean, default: true },
    optional_tip_enabled: { type: Boolean, default: true },
    website_url: { type: String, default: null },
    phone: { type: String, default: null },
    cover_url: { type: String, default: null },
    rating: { type: Number, default: 0 },
    review_count: { type: Number, default: 0 },
  }
);

/* ── Listing ───────────────────────────────────────────────── */
const listingSchema = new Schema(
  {
    seller_id: { type: Schema.Types.ObjectId, ref: "SellerProfile", default: null },
    shelter_id: { type: Schema.Types.ObjectId, ref: "ShelterProfile", default: null },
    species_id: { type: Schema.Types.ObjectId, ref: "Species", required: true },
    breed_id: { type: Schema.Types.ObjectId, ref: "Breed", default: null },
    title: localized,
    description: localized,
    price: { type: Number, required: true },
    price_negotiable: { type: Boolean, default: false },
    gender: { type: String, enum: ["male", "female", null], default: null },
    age_weeks: { type: Number, default: null },
    color: { type: String, default: null },
    microchip_number: { type: String, default: null },
    passport_number: { type: String, default: null },
    vaccinated: { type: Boolean, default: false },
    dewormed: { type: Boolean, default: false },
    vet_checked: { type: Boolean, default: false },
    pedigree: { type: Boolean, default: false },
    pedigree_organization: { type: String, default: null },
    ready_date: { type: Date, default: null },
    // The seller chooses to offer it. It only works through a Safe Deal.
    health_guarantee: { type: Boolean, default: false },
    location_city: { type: String, default: null },
    location_country: { type: String, default: "BE" },
    status: { type: String, enum: ["draft", "pending_review", "active", "sold", "expired", "archived"], default: "draft" },
    listing_type: { type: String, enum: ["sale", "adoption"], default: "sale" },
    owner_capability: { type: String, enum: ["seller", "shelter"], default: "seller" },
    is_featured: { type: Boolean, default: false },
    featured_until: { type: Date, default: null },
    view_count: { type: Number, default: 0 },
    inquiry_count: { type: Number, default: 0 },
    images: { type: [Schema.Types.Mixed], default: [] },
    documents: { type: [Schema.Types.Mixed], default: [] },
    published_at: { type: Date, default: null },
    expires_at: { type: Date, default: null },
  }
);

listingSchema.index(["status", "listing_type", "created_at"]);
listingSchema.index(["status", "species_id", "price"]);
listingSchema.index(["seller_id"]);
listingSchema.index(["shelter_id"]);

/* ── Inquiry / Review / Favorite ───────────────────────────── */
const inquirySchema = new Schema(
  {
    listing_id: { type: Schema.Types.ObjectId, ref: "Listing", default: null },
    // Direct profile-level messages (when not tied to a specific listing)
    seller_id: { type: Schema.Types.ObjectId, ref: "SellerProfile", default: null },
    shelter_id: { type: Schema.Types.ObjectId, ref: "ShelterProfile", default: null },
    vet_id: { type: Schema.Types.ObjectId, ref: "VetProfile", default: null },
    buyer_user_id: { type: Schema.Types.ObjectId, ref: "User", default: null },
    buyer_name: { type: String, required: true },
    buyer_email: { type: String, required: true },
    buyer_phone: { type: String, default: null },
    message: { type: String, required: true },
    status: { type: String, enum: ["new", "read", "replied", "closed"], default: "new" },
    // Set by a clinic when the client came to the visit.
    visit_at: { type: Date, default: null },
  }
);

inquirySchema.index(["listing_id", "created_at"]);
inquirySchema.index(["buyer_user_id", "created_at"]);

const reviewSchema = new Schema(
  {
    reviewer_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    seller_id: { type: Schema.Types.ObjectId, ref: "SellerProfile", default: null },
    shelter_id: { type: Schema.Types.ObjectId, ref: "ShelterProfile", default: null },
    vet_id: { type: Schema.Types.ObjectId, ref: "VetProfile", default: null },
    client_id: { type: Schema.Types.ObjectId, ref: "User", default: null },
    status: { type: String, enum: REVIEW_STATUSES, default: "published" },
    // True when a purchase, adoption or visit on PawTrust proves the contact.
    verified: { type: Boolean },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, default: null },
    body: { type: String, default: null },
  }
);

const favoriteSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    listing_id: { type: Schema.Types.ObjectId, ref: "Listing", required: true },
  }
);
favoriteSchema.index(["user_id", "listing_id"], { unique: true });

/* ── Listing document (verification) ───────────────────────── */
const listingDocumentSchema = new Schema(
  {
    seller_id: { type: Schema.Types.ObjectId, ref: "SellerProfile", required: true },
    listing_id: { type: Schema.Types.ObjectId, ref: "Listing", default: null },
    name: { type: String, required: true },
    type: { type: String, default: "other" },
    url: { type: String, default: null, index: true },
    mime_type: { type: String, default: null },
    verified: { type: Boolean, default: false },
    confidence: { type: Number, default: null },
    ai_notes: { type: String, default: null },
  }
);

/* ── Per-customer memory ───────────────────────────────────── */
const recentlyViewedSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    listing_id: { type: Schema.Types.ObjectId, ref: "Listing", required: true },
    viewed_at: { type: Date, default: Date.now },
  },
  { created: false }
);
recentlyViewedSchema.index(["user_id", "listing_id"], { unique: true });
recentlyViewedSchema.index(["user_id", "viewed_at"]);

const savedSearchSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    params: { type: Schema.Types.Mixed, default: {} },
    alert: { type: Boolean, default: false },
    last_alert_at: { type: Date, default: null },
  }
);

const buyerNoteSchema = new Schema(
  {
    author_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    buyer_user_id: { type: Schema.Types.ObjectId, ref: "User", default: null },
    buyer_email: { type: String, default: null },
    body: { type: String, required: true },
  }
);
buyerNoteSchema.index(["author_id", "buyer_email"]);

// One review per person and target, even with two simultaneous clicks.
TARGET_KEYS.forEach((key) => reviewSchema.index(["reviewer_id", key], { name: `one_review_${key}`, unique: true, where: { [key]: { $ne: null } } }));

/* ── Message (conversation thread on an inquiry) ───────────── */
const messageSchema = new Schema(
  {
    inquiry_id: { type: Schema.Types.ObjectId, ref: "Inquiry", required: true },
    sender_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true },
    read: { type: Boolean, default: false },
  }
);
messageSchema.index(["inquiry_id", "created_at"]);

/* ── Notification ──────────────────────────────────────────── */
const notificationSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: ["inquiry", "saved_search", "verification", "system"], default: "system" },
    title: { type: String, required: true },
    body: { type: String, default: null },
    link: { type: String, default: null },
    read: { type: Boolean, default: false },
  }
);
notificationSchema.index(["user_id", "created_at"]);

const donationSchema = new Schema(
  {
    shelter_id: { type: Schema.Types.ObjectId, ref: "ShelterProfile", required: true, index: true },
    donor_user_id: { type: Schema.Types.ObjectId, ref: "User", default: null },
    donor_name: { type: String, default: "Anonymous" },
    donor_email: { type: String, default: null },
    amount: { type: Number, required: true },        // gross, in cents
    platform_fee: { type: Number, required: true },  // 5% of amount, in cents
    net_amount: { type: Number, required: true },    // amount - platform_fee, in cents
    message: { type: String, default: null },
    status: { type: String, enum: ["pending", "paid", "failed", "refunded"], default: "pending" },
  }
);
donationSchema.index(["shelter_id", "created_at"]);

const dealSchema = new Schema(
  {
    listing_id: { type: Schema.Types.ObjectId, ref: "Listing", required: true },
    buyer_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    owner_user_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    seller_id: { type: Schema.Types.ObjectId, ref: "SellerProfile", default: null },
    shelter_id: { type: Schema.Types.ObjectId, ref: "ShelterProfile", default: null },
    kind: { type: String, enum: ["sale", "adoption"], required: true },
    // Copied from the listing, so later edits never change what was agreed.
    title: localized,
    image: { type: String, default: null },
    price: { type: Number, required: true },       // cents
    deposit: { type: Number, required: true },     // cents, paid online by the buyer
    commission: { type: Number, required: true },  // cents, kept by PawTrust
    payout: { type: Number, required: true },      // cents, sent to the owner
    payment_mode: { type: String, enum: ["test"], required: true },
    status: { type: String, enum: DEAL_STATUSES, default: "requested" },
    open: { type: Boolean, default: true },
    reserving: { type: Boolean, default: false },
    hold_until: { type: Date, default: null },
    guarantee: { type: Boolean, default: false },
    guarantee_until: { type: Date, default: null },
    remedy: { type: String, enum: [...REMEDIES, null], default: null },
    respond_by: { type: Date, default: null },
    handover_code: { type: String, default: null, select: false },
    code_attempts: { type: Number, default: 0 },
    problem: { type: String, default: null },
    owner_reply: { type: String, default: null },
    events: { type: [Schema.Types.Mixed], default: [] },
  },
  { updated: true }
);
// The database, not the code, guarantees one reservation per animal and one open request per buyer.
dealSchema.index(["listing_id"], { name: "one_reservation", unique: true, where: { reserving: true } });
dealSchema.index(["listing_id", "buyer_id"], { name: "one_request", unique: true, where: { open: true } });
dealSchema.index(["buyer_id", "created_at"]);
dealSchema.index(["owner_user_id", "created_at"]);

const purchaseSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    kind: { type: String, enum: ["feature", "vet_subscription"], required: true },
    amount: { type: Number, required: true }, // cents
    listing_id: { type: Schema.Types.ObjectId, ref: "Listing", default: null },
    payment_mode: { type: String, enum: ["test"], required: true },
  }
);

export const User = new Model("User", userSchema);
export const Species = new Model("Species", speciesSchema);
export const Breed = new Model("Breed", breedSchema);
export const SellerProfile = new Model("SellerProfile", sellerProfileSchema);
export const VetProfile = new Model("VetProfile", vetProfileSchema);
export const ShelterProfile = new Model("ShelterProfile", shelterProfileSchema);
export const Listing = new Model("Listing", listingSchema);
export const Inquiry = new Model("Inquiry", inquirySchema);
export const Review = new Model("Review", reviewSchema);
export const Favorite = new Model("Favorite", favoriteSchema);
export const ListingDocument = new Model("ListingDocument", listingDocumentSchema);
export const RecentlyViewed = new Model("RecentlyViewed", recentlyViewedSchema);
export const SavedSearch = new Model("SavedSearch", savedSearchSchema);
export const BuyerNote = new Model("BuyerNote", buyerNoteSchema);
export const Notification = new Model("Notification", notificationSchema);
export const Message = new Model("Message", messageSchema);
export const Donation = new Model("Donation", donationSchema);
/** Request counters. Each one is deleted some time after its window ends. */
const rateCounterSchema = new Schema({
  _id: { type: String, required: true },
  count: { type: Number, default: 0 },
  expires_at: { type: Date, required: true, index: true },
}, { created: false });
export const RateCounter = new Model("RateCounter", rateCounterSchema);

const storedFileSchema = new Schema({
  owner_id: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  purpose: { type: String, enum: ["photo", "document"], required: true },
  mime_type: { type: String, required: true },
  size: { type: Number, required: true }, // bytes
});
/** What is known about an uploaded file. Its content is in the file_parts table. */
export const StoredFile = new Model("StoredFile", storedFileSchema);

export const Deal = new Model("Deal", dealSchema);

export const Purchase = new Model("Purchase", purchaseSchema);
