import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Award, CheckCircle2, ChevronLeft, CircleHelp, FileText, Fingerprint, Heart, MapPin, PawPrint, Shield, ShieldAlert, Star, Syringe } from "lucide-react";
import { InquiryForm } from "@/components/marketplace/inquiry-form";
import { ListingCard } from "@/components/marketplace/listing-card";
import { ListingGallery } from "@/components/marketplace/listing-gallery";
import { RecordView } from "@/components/marketplace/record-view";
import { FavoriteButton } from "@/components/ui/favorite-button";
import { ShareButton } from "@/components/ui/share-button";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { getAuthUser } from "@/lib/auth";
import { getListingDetail, getSimilarListings, type PublicListing } from "@/lib/public-data";
import { loginPath } from "@/lib/return-to";
import { formatAge, formatPrice } from "@/lib/utils";

type Props = { params: Promise<{ locale: string; id: string }> };
const SIMILAR_COUNT = 4;
const DESCRIPTION_LENGTH = 155;
const loadListing = cache(getListingDetail);
const localize = (value: Record<string, string>, locale: string) => value[locale] || value.en || "";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const listing = await loadListing(id);
  if (!listing) return {};
  const title = localize(listing.title, locale);
  return {
    title,
    description: localize(listing.description, locale).slice(0, DESCRIPTION_LENGTH) || undefined,
    openGraph: { title, images: listing.images[0] ? [listing.images[0].url] : undefined },
  };
}

export default async function ListingDetailPage({ params }: Props) {
  const { locale, id } = await params;
  const listing = await loadListing(id);
  if (!listing) notFound();
  const [t, tc, similar, viewer] = await Promise.all([
    getTranslations({ locale, namespace: "listing" }),
    getTranslations({ locale, namespace: "card" }),
    getSimilarListings(listing.species.id, listing.id, listing.listing_type, SIMILAR_COUNT),
    getAuthUser(),
  ]);
  const title = localize(listing.title, locale);
  const breed = localize(listing.breed.name, locale);
  const description = localize(listing.description, locale);
  const isAdoption = listing.listing_type === "adoption";
  const priceLabel = isAdoption ? t("forAdoption") : formatPrice(listing.price, locale);
  const facts = [
    { label: t("breed"), value: breed },
    { label: t("age"), value: listing.age_weeks ? formatAge(listing.age_weeks, locale) : "" },
    { label: t("gender"), value: listing.gender ? tc(listing.gender as "male" | "female") : "" },
    { label: t("size"), value: String(listing.breed.size ?? "") },
    { label: t("energy"), value: String(listing.breed.energy_level ?? "").replace("_", " ") },
    { label: t("kids"), value: listing.breed.good_with_kids ? t("yes") : "" },
    { label: t("pets"), value: listing.breed.good_with_other_pets ? t("yes") : "" },
  ].filter((fact) => fact.value);

  return (
    <div className="min-h-screen bg-[var(--t-bg)] pb-24 lg:pb-0">
      <RecordView listingId={listing.id} />
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-4 sm:py-6">
        <div className="flex items-center justify-between mb-4">
          <Link href={`/${locale}/search${isAdoption ? "?type=adoption" : ""}`} className="inline-flex items-center gap-1 min-h-10 text-sm font-semibold text-[var(--t-text)] hover:underline"><ChevronLeft size={16} aria-hidden /> {t("back")}</Link>
          <ShareButton title={title} />
        </div>
        <div className="relative">
          {listing.images.length > 0 ? <ListingGallery images={listing.images} title={title} />
            : <div className="h-56 rounded-2xl bg-[var(--t-elevated)] flex items-center justify-center text-[var(--t-text-muted)]"><PawPrint size={40} aria-hidden /></div>}
          <FavoriteButton listingId={listing.id} name={title} />
        </div>

        <div className="grid lg:grid-cols-[1fr_380px] gap-8 lg:gap-12 mt-8">
          <div className="space-y-8 min-w-0">
            <header>
              <h1 className="text-2xl lg:text-4xl font-bold text-[var(--t-text)] tracking-[-0.02em] text-balance">{title}</h1>
              <p className="flex items-center gap-1.5 text-[var(--t-text-secondary)] mt-3"><MapPin size={15} aria-hidden /> {[listing.location_city, listing.location_country].filter(Boolean).join(", ")}</p>
            </header>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 border-y border-[var(--t-border)] py-6">
              {facts.map(({ label, value }) => <div key={label}><dt className="text-sm text-[var(--t-text-muted)]">{label}</dt><dd className="font-semibold text-[var(--t-text)] capitalize">{value}</dd></div>)}
            </dl>
            <section>
              <h2 className="text-lg font-bold text-[var(--t-text)] mb-3">{t("description")}</h2>
              <p className="text-[var(--t-text-secondary)] leading-relaxed whitespace-pre-line max-w-prose">{description || t("noDescription")}</p>
            </section>
            <HealthSection listing={listing} t={t} />
          </div>

          <aside id="contact" className="scroll-mt-24">
            <div className="lg:sticky lg:top-24 space-y-4">
              <div className="rounded-2xl border border-[var(--t-border-hover)] bg-[var(--t-surface)] p-6">
                <p className="text-3xl font-bold text-[var(--t-text)] tabular-nums">{priceLabel}</p>
                {!isAdoption && listing.price_negotiable && <p className="text-sm text-[var(--t-text-secondary)]">{t("negotiable")}</p>}
                <h2 className="font-bold text-[var(--t-text)] mt-5 mb-3">{t(isAdoption ? "contactShelter" : "contactSeller")}</h2>
                {viewer ? <InquiryForm listingId={listing.id} />
                  : <Link href={loginPath(locale, `/${locale}/listings/${listing.id}`)} className="btn-primary w-full inline-flex justify-center">{t("signInToContact")}</Link>}
              </div>
              <OwnerCard listing={listing} locale={locale} t={t} verifiedLabel={tc("verified")} />
              <p className="flex gap-3 rounded-2xl border border-[var(--t-border)] p-4 text-sm text-[var(--t-text-secondary)]"><ShieldAlert size={18} aria-hidden className="shrink-0 text-[var(--t-gold-text)]" /> {t("safety")}</p>
            </div>
          </aside>
        </div>

        {similar.length > 0 && (
          <section className="mt-14">
            <h2 className="text-lg font-bold text-[var(--t-text)] mb-4">{t("similar")}</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">{similar.map((item) => <ListingCard key={item.id} listing={item} />)}</div>
          </section>
        )}
      </div>
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-[var(--z-sticky)] flex items-center justify-between gap-4 bg-[var(--t-surface)] border-t border-[var(--t-border-hover)] px-4 py-3">
        <span className="font-bold text-[var(--t-text)] tabular-nums">{priceLabel}</span>
        <a href="#contact" className="btn-primary">{t(isAdoption ? "contactShelter" : "contactSeller")}</a>
      </div>
    </div>
  );
}

type Translate = Awaited<ReturnType<typeof getTranslations>>;

function HealthSection({ listing, t }: { listing: PublicListing; t: Translate }) {
  const checks = [
    { icon: Fingerprint, label: t("microchipped"), ok: listing.microchipped },
    { icon: Syringe, label: t("vaccinated"), ok: listing.vaccinated },
    { icon: Shield, label: t("dewormed"), ok: listing.dewormed },
    { icon: Heart, label: t("vetChecked"), ok: listing.vet_checked },
    { icon: Award, label: t("pedigree"), ok: listing.pedigree },
  ];
  return (
    <section>
      <h2 className="text-lg font-bold text-[var(--t-text)] mb-3">{t("health")}</h2>
      <ul className="grid sm:grid-cols-2 gap-x-8 divide-y divide-[var(--t-border)] sm:divide-y-0">
        {checks.map(({ icon: Icon, label, ok }) => (
          <li key={label} className="flex items-center gap-3 py-2.5">
            <Icon size={18} aria-hidden className={ok ? "text-[var(--t-teal-text)]" : "text-[var(--t-text-muted)]"} />
            <span className="font-medium text-[var(--t-text)]">{label}</span>
            <span className="ml-auto flex items-center gap-1 text-sm text-[var(--t-text-secondary)]">
              {ok ? <CheckCircle2 size={14} aria-hidden /> : <CircleHelp size={14} aria-hidden />}{t(ok ? "declared" : "notProvided")}
            </span>
          </li>
        ))}
      </ul>
      <h3 className="font-bold text-[var(--t-text)] mt-6 mb-2">{t("documents")}</h3>
      {listing.documents.length === 0 ? <p className="text-sm text-[var(--t-text-secondary)]">{t("noDocuments")}</p> : (
        <ul className="flex flex-wrap gap-2">
          {listing.documents.map((doc: { name: string; url: string }) => (
            <li key={doc.url}><a href={doc.url} target="_blank" rel="noopener noreferrer" className="btn-secondary inline-flex items-center gap-2 text-sm"><FileText size={14} aria-hidden /> {doc.name}</a></li>
          ))}
        </ul>
      )}
    </section>
  );
}

function OwnerCard({ listing, locale, t, verifiedLabel }: { listing: PublicListing; locale: string; t: Translate; verifiedLabel: string }) {
  const { seller } = listing;
  const isShelter = listing.owner_capability === "shelter";
  return (
    <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6">
      <p className="font-bold text-[var(--t-text)]">{seller.business_name}</p>
      <div className="flex flex-wrap items-center gap-3 mt-2">
        {seller.verification_status === "verified" && <VerifiedBadge size="sm" label={verifiedLabel} />}
        {seller.review_count > 0 && <span className="flex items-center gap-1 text-sm text-[var(--t-text-secondary)]"><Star size={13} aria-hidden /> {seller.rating.toFixed(1)} ({seller.review_count})</span>}
      </div>
      {seller.slug && seller.verification_status === "verified" && (
        <Link href={`/${locale}/${isShelter ? "shelters" : "breeders"}/${seller.slug}`} className="inline-block mt-4 text-sm font-semibold text-[var(--t-accent-text)] hover:underline">{t(isShelter ? "viewShelter" : "viewSeller")}</Link>
      )}
    </div>
  );
}
