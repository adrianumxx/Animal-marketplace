import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ListingCard } from "@/components/marketplace/listing-card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getSpeciesPage } from "@/lib/public-data";

type Props = { params: Promise<{ locale: string; slug: string }> };
const loadSpecies = cache(getSpeciesPage);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const [data, t] = await Promise.all([loadSpecies(slug), getTranslations({ locale, namespace: "animals" })]);
  return data ? { title: t("title", { name: data.species.name[locale] }) } : {};
}

export default async function SpeciesPage({ params }: Props) {
  const { locale, slug } = await params;
  const data = await loadSpecies(slug);
  if (!data) notFound();
  const [t, tb] = await Promise.all([getTranslations({ locale, namespace: "animals" }), getTranslations({ locale, namespace: "browse" })]);
  const name = data.species.name[locale];

  return (
    <div className="min-h-screen bg-[var(--t-bg)]">
      <PageHeader title={t("title", { name })} subtitle={data.listings.length ? tb("count", { count: data.listings.length }) : undefined}
        crumbs={[{ label: "PawTrust", href: `/${locale}` }, { label: tb("heading"), href: `/${locale}/search` }, { label: name }]} />
      <div className="max-w-[1760px] mx-auto px-4 sm:px-10 lg:px-20 py-10">
        {data.breeds.length > 0 && (
          <nav aria-label={t("breeds")} className="flex flex-wrap gap-2 mb-8">
            {data.breeds.map((breed) => <Link key={breed.slug} href={`/${locale}/breeds/${breed.slug}`} className="inline-flex items-center min-h-10 px-4 rounded-full border border-[var(--t-border-hover)] text-sm font-semibold text-[var(--t-text-secondary)] hover:text-[var(--t-text)]">{breed.name[locale]}</Link>)}
          </nav>
        )}
        {data.listings.length === 0 ? <EmptyState title={t("none")} action={{ href: `/${locale}/search`, label: t("browse") }} />
          : <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">{data.listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div>}
      </div>
    </div>
  );
}
