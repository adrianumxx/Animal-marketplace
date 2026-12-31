import { Photo } from "@/components/ui/photo";
import Link from "next/link";
import { MapPin, PawPrint, Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { FavoriteButton } from "@/components/ui/favorite-button";
import { GUARANTEE_DAYS } from "@/lib/deal-rules";
import { formatAge, formatPrice } from "@/lib/utils";

type Localized = Record<string, string>;

export interface ListingCardData {
  id: string;
  title: Localized;
  price: number;
  listing_type?: string;
  gender?: string | null;
  age_weeks?: number | null;
  location_city?: string | null;
  location_country?: string;
  pedigree?: boolean;
  health_guarantee?: boolean;
  is_featured?: boolean;
  images?: { url: string }[];
  breed?: { name?: Localized } | null;
  seller?: { verification_status?: string; rating?: number; review_count?: number };
}

export function ListingCard({ listing, eager = false }: { listing: ListingCardData; eager?: boolean }) {
  const t = useTranslations("card");
  const tg = useTranslations("guarantee");
  const locale = useLocale();
  const text = (value?: Localized) => value?.[locale] || value?.en || "";
  const name = text(listing.breed?.name) || text(listing.title);
  const image = listing.images?.[0]?.url;
  const details = [
    listing.age_weeks ? formatAge(listing.age_weeks, locale) : "",
    listing.gender === "male" ? t("male") : listing.gender === "female" ? t("female") : "",
  ].filter(Boolean).join(" · ");
  const rating = listing.seller?.review_count ? listing.seller.rating ?? 0 : 0;

  return (
    <article className="listing-card group relative bg-[var(--t-surface)] border border-[var(--t-border)] rounded-2xl overflow-hidden focus-within:border-[var(--color-accent)]">
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--t-elevated)]">
        {image ? (
          <Photo
            src={image} alt="" fill loading={eager ? "eager" : "lazy"}
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[var(--t-text-muted)]"><PawPrint size={32} aria-hidden /></div>
        )}
        <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5">
          {listing.seller?.verification_status === "verified" && <span className="badge badge-on-photo">{t("verified")}</span>}
          {listing.health_guarantee && <span className="badge badge-on-photo">{tg("name", { days: GUARANTEE_DAYS })}</span>}
          {listing.is_featured && <span className="badge badge-on-photo">{t("featured")}</span>}
          {listing.pedigree && <span className="badge badge-on-photo">{t("pedigree")}</span>}
        </div>
      </div>
      <FavoriteButton listingId={listing.id} name={name} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-[var(--t-text)] text-sm leading-snug line-clamp-1">
            <Link href={`/${locale}/listings/${listing.id}`} className="after:absolute after:inset-0 after:z-10 after:content-['']">{name}</Link>
          </h3>
          {rating > 0 && (
            <span className="flex items-center gap-1 shrink-0 text-xs text-[var(--t-text-secondary)] tabular-nums">
              <Star size={11} aria-hidden className="fill-[var(--color-accent)] text-[var(--color-accent)]" />
              <span className="sr-only">{t("rating", { rating: rating.toFixed(1) })}</span>
              <span aria-hidden>{rating.toFixed(1)}</span>
            </span>
          )}
        </div>
        {details && <p className="text-xs text-[var(--t-text-secondary)] mt-1">{details}</p>}
        <p className="flex items-center gap-1 text-xs text-[var(--t-text-muted)] mt-1">
          <MapPin size={11} aria-hidden /> {[listing.location_city, listing.location_country].filter(Boolean).join(", ")}
        </p>
        <p className="mt-2 font-bold text-[var(--t-text)] tabular-nums">
          {listing.listing_type === "adoption" ? t("forAdoption") : formatPrice(listing.price ?? 0, locale)}
        </p>
      </div>
    </article>
  );
}
