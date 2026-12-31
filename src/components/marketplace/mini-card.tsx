"use client";

import { Photo } from "@/components/ui/photo";
import Link from "next/link";
import { PawPrint } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { FavoriteEntry, Listing } from "@/lib/api-client";
import { formatPrice } from "@/lib/utils";

export interface MiniListing { id: string; name: string; price: number; adoption: boolean; place: string; image?: string }

const pick = (value: Record<string, string> | undefined, locale: string) => value?.[locale] || value?.en || "";
const place = (city?: string | null, country?: string | null) => [city, country].filter(Boolean).join(", ");

export const miniFromListing = (listing: Listing, locale: string): MiniListing => ({
  id: listing.id, name: pick(listing.title, locale), price: listing.price, adoption: listing.listing_type === "adoption",
  place: place(listing.location_city, listing.location_country), image: listing.images[0]?.url,
});

/** Null when the listing behind the entry was deleted. */
export function miniFromEntry({ listing_id: listing }: Pick<FavoriteEntry, "listing_id">, locale: string): MiniListing | null {
  if (!listing) return null;
  return {
    id: listing._id, name: pick(listing.title, locale) || pick(listing.breed_id?.name, locale), price: listing.price ?? 0, adoption: listing.listing_type === "adoption",
    place: place(listing.location_city, listing.location_country), image: listing.images?.[0]?.url,
  };
}

export function MiniCard({ item, action }: { item: MiniListing; action?: React.ReactNode }) {
  const t = useTranslations("card");
  const locale = useLocale();
  return (
    <div className="relative rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] overflow-hidden">
      <Link href={`/${locale}/listings/${item.id}`} className="block">
        <div className="relative aspect-[4/3] bg-[var(--t-elevated)] flex items-center justify-center text-[var(--t-text-muted)]">
          {item.image ? <Photo src={item.image} alt="" fill className="object-cover" sizes="(max-width: 640px) 50vw, 260px" /> : <PawPrint size={28} aria-hidden />}
        </div>
        <div className="p-4">
          <p className="font-bold text-sm text-[var(--t-text)] line-clamp-2">{item.name}</p>
          <p className="text-sm text-[var(--t-text-secondary)] mt-0.5">{item.place}</p>
          <p className="text-sm font-bold text-[var(--t-text)] tabular-nums mt-1">{item.adoption ? t("forAdoption") : formatPrice(item.price, locale)}</p>
        </div>
      </Link>
      {action && <div className="absolute top-2 right-2">{action}</div>}
    </div>
  );
}
