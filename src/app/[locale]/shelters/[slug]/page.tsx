import { cache } from "react";
import type { Metadata } from "next";
import { Photo } from "@/components/ui/photo";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Globe, MapPin, Phone, Star } from "lucide-react";
import { ListingCard } from "@/components/marketplace/listing-card";
import { DonatePanel } from "@/components/shelter/donate-panel";
import { EmptyState } from "@/components/ui/empty-state";
import { ReviewList } from "@/components/ui/review-list";
import { MessageButton } from "@/components/ui/message-button";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { paymentsEnabled } from "@/lib/payments";
import { getShelterBySlug } from "@/lib/public-data";

type Props = { params: Promise<{ locale: string; slug: string }> };
type Shelter = {
  id: string; organization_name: string; bio?: Record<string, string>; location_city?: string; location_country?: string; phone?: string;
  website_url?: string; cover_url?: string; rating?: number; review_count?: number; donation_enabled?: boolean;
};
const loadShelter = cache(getShelterBySlug);
const LINK = "btn-secondary inline-flex items-center justify-center gap-2";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await loadShelter((await params).slug);
  return data ? { title: (data.shelter as unknown as Shelter).organization_name } : {};
}

export default async function ShelterDetailPage({ params }: Props) {
  const { locale, slug } = await params;
  const data = await loadShelter(slug);
  if (!data) notFound();
  const [t, td, tc, tv, tm] = await Promise.all(["refuge", "directory", "card", "vet", "listing"].map((namespace) => getTranslations({ locale, namespace })));
  const shelter = data.shelter as unknown as Shelter;
  const bio = shelter.bio?.[locale] || shelter.bio?.en;

  return (
    <div className="min-h-screen bg-[var(--t-bg)]">
      {shelter.cover_url && <div className="relative h-48 sm:h-64"><Photo src={shelter.cover_url} alt="" fill priority className="object-cover" sizes="100vw" /></div>}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        <header className="flex flex-col sm:flex-row justify-between gap-5">
          <div className="min-w-0">
            <h1 className="text-3xl font-bold text-[var(--t-text)] tracking-[-0.02em]">{shelter.organization_name}</h1>
            <VerifiedBadge label={tc("verified")} className="mt-2" />
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 mt-3 text-sm text-[var(--t-text-secondary)]">
              <span className="flex items-center gap-1.5"><MapPin size={14} aria-hidden />{[shelter.location_city, shelter.location_country].filter(Boolean).join(", ")}</span>
              <span className="flex items-center gap-1.5"><Star size={14} aria-hidden />{shelter.review_count ? `${Number(shelter.rating).toFixed(1)} · ${td("reviews", { count: shelter.review_count })}` : td("noReviews")}</span>
            </div>
            {bio && <p className="text-[var(--t-text-secondary)] leading-relaxed whitespace-pre-line max-w-prose mt-5">{bio}</p>}
          </div>
          <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
            <MessageButton target={{ shelter_id: shelter.id }} recipientName={shelter.organization_name} label={tm("contactShelter")} />
            {shelter.phone && <a href={`tel:${shelter.phone}`} className={LINK}><Phone size={15} aria-hidden /> {tv("call")}</a>}
            {shelter.website_url && <a href={shelter.website_url} target="_blank" rel="noopener noreferrer" className={LINK}><Globe size={15} aria-hidden /> {tv("website")}</a>}
          </div>
        </header>
        <section>
          <h2 className="text-xl font-bold text-[var(--t-text)] mb-5">{t("animals")}</h2>
          {data.listings.length === 0 ? <EmptyState title={t("none")} /> : <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">{data.listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div>}
        </section>
        <ReviewList reviews={data.reviews} title={tv("reviews")} />
        {shelter.donation_enabled !== false && (paymentsEnabled() ? <DonatePanel shelterId={shelter.id} shelterName={shelter.organization_name} />
          : <section className="border-t border-[var(--t-border)] pt-6"><h2 className="font-bold text-[var(--t-text)]">{t("donateTitle")}</h2><p className="text-sm text-[var(--t-text-secondary)] mt-1 max-w-prose">{t("donateText")}</p></section>)}
      </div>
    </div>
  );
}
