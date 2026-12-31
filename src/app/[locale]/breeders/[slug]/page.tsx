import { cache } from "react";
import type { Metadata } from "next";
import { Photo } from "@/components/ui/photo";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Globe, MapPin, Phone, Star } from "lucide-react";
import { ListingCard } from "@/components/marketplace/listing-card";
import { MessageButton } from "@/components/ui/message-button";
import { ReviewList } from "@/components/ui/review-list";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { getSellerBySlug } from "@/lib/public-data";

type Props = { params: Promise<{ locale: string; slug: string }> };
type SellerProfile = {
  id: string; business_name: string; bio?: Record<string, string>; location_city?: string; location_country?: string;
  years_experience?: number; total_sales?: number; website_url?: string; phone?: string; rating: number; review_count: number;
  avatar_url?: string; cover_url?: string;
};
const loadSeller = cache(getSellerBySlug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await loadSeller((await params).slug);
  return data ? { title: (data.seller as unknown as SellerProfile).business_name } : {};
}

export default async function SellerProfilePage({ params }: Props) {
  const { locale, slug } = await params;
  const data = await loadSeller(slug);
  if (!data) notFound();
  const [t, td, tc, tv] = await Promise.all(["seller", "directory", "card", "vet"].map((namespace) => getTranslations({ locale, namespace })));
  const seller = data.seller as unknown as SellerProfile;
  const photo = seller.avatar_url || seller.cover_url;
  const bio = seller.bio?.[locale] || seller.bio?.en;
  const contactClass = "btn-secondary inline-flex items-center justify-center gap-2";

  return (
    <div className="min-h-screen bg-[var(--t-bg)]">
      {seller.cover_url && <div className="relative h-48 sm:h-64"><Photo src={seller.cover_url} alt="" fill priority className="object-cover" sizes="100vw" /></div>}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <header className="bg-[var(--t-surface)] rounded-2xl border border-[var(--t-border)] p-6 flex flex-col sm:flex-row gap-5">
          {photo ? <Photo src={photo} alt="" width={80} height={80} className="w-20 h-20 rounded-2xl object-cover shrink-0" />
            : <div aria-hidden className="w-20 h-20 rounded-2xl shrink-0 bg-[var(--color-accent-strong)] text-white text-3xl font-bold flex items-center justify-center">{seller.business_name.charAt(0)}</div>}
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold text-[var(--t-text)]">{seller.business_name}</h1>
            <VerifiedBadge label={tc("verified")} className="mt-2" />
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 mt-3 text-sm text-[var(--t-text-secondary)]">
              <span className="flex items-center gap-1.5"><MapPin size={14} aria-hidden />{[seller.location_city, seller.location_country].filter(Boolean).join(", ")}</span>
              <span className="flex items-center gap-1.5"><Star size={14} aria-hidden />{seller.review_count ? `${seller.rating.toFixed(1)} · ${td("reviews", { count: seller.review_count })}` : td("noReviews")}</span>
              {Boolean(seller.years_experience) && <span>{td("years", { count: seller.years_experience ?? 0 })} {td("experience")}</span>}
              {Boolean(seller.total_sales) && <span>{seller.total_sales} {td("rehomed")}</span>}
            </div>
          </div>
          <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
            <MessageButton target={{ seller_id: seller.id }} recipientName={seller.business_name} label={tv("message")} />
            {seller.phone && <a href={`tel:${seller.phone}`} className={contactClass}><Phone size={15} aria-hidden /> {tv("call")}</a>}
            {seller.website_url && <a href={seller.website_url} target="_blank" rel="noopener noreferrer" className={contactClass}><Globe size={15} aria-hidden /> {tv("website")}</a>}
          </div>
        </header>
        {bio && (
          <section className="bg-[var(--t-surface)] rounded-2xl border border-[var(--t-border)] p-6">
            <h2 className="text-lg font-bold text-[var(--t-text)] mb-3">{t("about")}</h2>
            <p className="text-[var(--t-text-secondary)] leading-relaxed whitespace-pre-line max-w-prose">{bio}</p>
          </section>
        )}
        {data.listings.length > 0 && (
          <section>
            <h2 className="text-lg font-bold text-[var(--t-text)] mb-4">{t("activeListings")} ({data.listings.length})</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">{data.listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div>
          </section>
        )}
        <ReviewList reviews={data.reviews} title={t("reviewsTitle")} />
      </div>
    </div>
  );
}
