import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight, Bird, Cat, CheckCircle, Dog, FileCheck, Fish, MessageCircle, PawPrint, Rabbit, ShieldCheck } from "lucide-react";
import { PersonalizedSections } from "@/components/home/personalized-sections";
import { ListingCard } from "@/components/marketplace/listing-card";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchBar } from "@/components/ui/search-bar";
import { getFeaturedListings } from "@/lib/public-data";

const LATEST_COUNT = 8;
const HERO_PHOTO = "https://images.unsplash.com/photo-1601979031925-424e53b6caaa?w=1200&h=1400&fit=crop";
const SPECIES = [["dogs", Dog], ["cats", Cat], ["rabbits", Rabbit], ["birds", Bird], ["horses", PawPrint], ["exotic", Fish]] as const;
const WHY = [["verified", ShieldCheck], ["documented", FileCheck], ["safe", MessageCircle]] as const;
const SECTION = "max-w-[1760px] mx-auto px-4 sm:px-10 lg:px-20";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const [t, listings] = await Promise.all([getTranslations({ locale, namespace: "home" }), getFeaturedListings(LATEST_COUNT)]);

  return (
    <div className="bg-[var(--t-bg)]">
      <section className={`${SECTION} grid lg:grid-cols-[1.1fr_0.9fr] gap-10 xl:gap-20 items-center py-10 lg:py-16`}>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--t-accent-text)] mb-4">{t("hero.badge")}</p>
          <h1 className="font-[family-name:var(--font-display)] font-black text-[var(--t-text)] tracking-[-0.03em] leading-[1.02] text-balance text-[clamp(2.5rem,6vw,5.5rem)]">{t("heroLine")}</h1>
          <p className="text-lg text-[var(--t-text-secondary)] leading-relaxed max-w-xl mt-6 mb-8 text-pretty">{t("heroText")}</p>
          <SearchBar locale={locale} />
          <ul className="flex flex-wrap gap-x-6 gap-y-2 mt-6">
            {(["listings", "breeders", "gdpr"] as const).map((key) => (
              <li key={key} className="flex items-center gap-2 text-sm text-[var(--t-text-secondary)]"><CheckCircle size={14} aria-hidden className="text-[var(--t-teal-text)]" /> {t(`trust.${key}`)}</li>
            ))}
          </ul>
        </div>
        <div className="relative aspect-[4/3] lg:aspect-[4/5] lg:max-h-[640px] rounded-3xl overflow-hidden bg-[var(--t-elevated)]">
          <Image src={HERO_PHOTO} alt="" fill priority className="object-cover" sizes="(max-width: 1024px) 100vw, 45vw" />
        </div>
      </section>

      <nav aria-label={t("categories.title")} className="border-y border-[var(--t-border)]">
        <ul className={`${SECTION} grid grid-cols-3 sm:grid-cols-6 gap-2 py-4`}>
          {SPECIES.map(([slug, Icon]) => (
            <li key={slug}>
              <Link href={`/${locale}/species/${slug}`} className="flex flex-col items-center gap-2 rounded-xl py-3 text-sm font-semibold text-[var(--t-text-secondary)] hover:text-[var(--t-text)] hover:bg-[var(--t-fill)] transition-colors">
                <Icon size={24} strokeWidth={1.5} aria-hidden /> {t(`categories.${slug}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <PersonalizedSections locale={locale} />

      <section className={`${SECTION} py-14`}>
        <div className="flex items-end justify-between gap-4 mb-6">
          <h2 className="text-2xl sm:text-3xl font-bold text-[var(--t-text)] tracking-[-0.02em]">{t("latest")}</h2>
          <Link href={`/${locale}/search`} className="inline-flex items-center gap-1.5 min-h-10 text-sm font-semibold text-[var(--t-accent-text)] hover:underline">{t("featured.viewAll")} <ArrowRight size={14} aria-hidden /></Link>
        </div>
        {listings.length === 0 ? <EmptyState title={t("noneTitle")} hint={t("noneHint")} action={{ href: `/${locale}/search`, label: t("featured.explore") }} />
          : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">{listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div>}
      </section>

      <section className="bg-[var(--t-surface)] border-y border-[var(--t-border)]">
        <div className={`${SECTION} py-14 grid lg:grid-cols-[1fr_2fr] gap-10`}>
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--t-text)] tracking-[-0.02em]">{t("why.title")}</h2>
            <p className="text-[var(--t-text-secondary)] mt-3 max-w-sm">{t("why.subtitle")}</p>
          </div>
          <ul className="divide-y divide-[var(--t-border)]">
            {WHY.map(([key, Icon]) => (
              <li key={key} className="flex gap-4 py-5 first:pt-0 last:pb-0">
                <Icon size={22} aria-hidden className="shrink-0 mt-0.5 text-[var(--t-accent-text)]" />
                <div><h3 className="font-bold text-[var(--t-text)]">{t(`why.${key}.title`)}</h3><p className="text-[var(--t-text-secondary)] mt-1 max-w-prose">{t(`why.${key}.desc`)}</p></div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${SECTION} py-14 grid md:grid-cols-2 gap-10 md:divide-x divide-[var(--t-border)]`}>
        <div>
          <h2 className="text-xl font-bold text-[var(--t-text)]">{t("adoptTitle")}</h2>
          <p className="text-[var(--t-text-secondary)] mt-2 mb-5 max-w-md">{t("adoptText")}</p>
          <Link href={`/${locale}/search?type=adoption`} className="btn-primary inline-flex">{t("adoptCta")}</Link>
        </div>
        <div className="md:pl-10">
          <h2 className="text-xl font-bold text-[var(--t-text)]">{t("sellTitle")}</h2>
          <p className="text-[var(--t-text-secondary)] mt-2 mb-5 max-w-md">{t("sellText")}</p>
          <Link href={`/${locale}/become-a-seller`} className="btn-secondary inline-flex">{t("sellCta")}</Link>
        </div>
      </section>
    </div>
  );
}
