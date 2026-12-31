import type { Metadata } from "next";
import Link from "next/link";
import { Photo } from "@/components/ui/photo";
import { getTranslations } from "next-intl/server";
import { MapPin, Star } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { getVerifiedSellers } from "@/lib/public-data";

type Props = { params: Promise<{ locale: string }> };
type SellerRow = Awaited<ReturnType<typeof getVerifiedSellers>>[number] & {
  business_name: string; slug: string; location_city?: string; location_country?: string; avatar_url?: string; cover_url?: string;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "directory" });
  return { title: t("breedersTitle") };
}

export default async function BreedersPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "directory" });
  const tc = await getTranslations({ locale, namespace: "card" });
  const sellers = (await getVerifiedSellers()) as SellerRow[];

  return (
    <div className="min-h-screen bg-[var(--t-bg)]">
      <PageHeader title={t("breedersTitle")} subtitle={sellers.length ? t("breedersCount", { count: sellers.length }) : undefined}
        crumbs={[{ label: "PawTrust", href: `/${locale}` }, { label: t("breedersTitle") }]} />
      <div className="max-w-[1760px] mx-auto px-4 sm:px-10 lg:px-20 py-10">
        {sellers.length === 0 ? (
          <EmptyState title={t("breedersEmpty")} hint={t("emptyHint")} action={{ href: `/${locale}/become-a-seller`, label: t("join") }} />
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
            {sellers.map((seller) => {
              const photo = seller.avatar_url || seller.cover_url;
              return (
                <Link key={seller.id} href={`/${locale}/breeders/${seller.slug}`} className="listing-card bg-[var(--t-surface)] rounded-2xl border border-[var(--t-border)] p-6">
                  <div className="flex items-center gap-4">
                    {photo ? <Photo src={photo} alt="" width={56} height={56} className="w-14 h-14 rounded-xl object-cover shrink-0" />
                      : <div aria-hidden className="w-14 h-14 rounded-xl shrink-0 bg-[var(--color-accent-strong)] text-white text-xl font-bold flex items-center justify-center">{seller.business_name.charAt(0)}</div>}
                    <div className="min-w-0">
                      <h2 className="font-bold text-[var(--t-text)] truncate">{seller.business_name}</h2>
                      <VerifiedBadge size="sm" label={tc("verified")} className="mt-1" />
                    </div>
                  </div>
                  {seller.specialties.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-4">
                      {seller.specialties.map((name: string) => <span key={name} className="badge badge-neutral capitalize">{name}</span>)}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-4 text-sm text-[var(--t-text-secondary)]">
                    <span className="flex items-center gap-1.5"><MapPin size={13} aria-hidden />{[seller.location_city, seller.location_country].filter(Boolean).join(", ")}</span>
                    <span className="flex items-center gap-1.5 tabular-nums"><Star size={13} aria-hidden />{seller.review_count ? `${seller.rating.toFixed(1)} · ${t("reviews", { count: seller.review_count })}` : t("noReviews")}</span>
                    {seller.years_experience > 0 && <span>{t("years", { count: seller.years_experience })} {t("experience")}</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
