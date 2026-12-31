import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ListingCard } from "@/components/marketplace/listing-card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getBreedPage } from "@/lib/public-data";

type Props = { params: Promise<{ locale: string; slug: string }> };
const loadBreed = cache(getBreedPage);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const [data, t] = await Promise.all([loadBreed(slug), getTranslations({ locale, namespace: "animals" })]);
  return data ? { title: t("title", { name: data.breed.name[locale] }) } : {};
}

export default async function BreedPage({ params }: Props) {
  const { locale, slug } = await params;
  const data = await loadBreed(slug);
  if (!data) notFound();
  const { breed, species, listings } = data;
  const [t, tb, tl] = await Promise.all(["animals", "browse", "listing"].map((namespace) => getTranslations({ locale, namespace })));
  const traits = [
    breed.size && `${tl("size")}: ${breed.size}`,
    breed.energy_level && `${tl("energy")}: ${String(breed.energy_level).replace("_", " ")}`,
    breed.good_with_kids && tl("kids"),
    breed.good_with_other_pets && tl("pets"),
  ].filter((trait): trait is string => Boolean(trait));
  const speciesCrumb = species.slug ? [{ label: species.name[locale], href: `/${locale}/species/${species.slug}` }] : [];

  return (
    <div className="min-h-screen bg-[var(--t-bg)]">
      <PageHeader title={t("title", { name: breed.name[locale] })} subtitle={listings.length ? tb("count", { count: listings.length }) : undefined}
        crumbs={[{ label: "PawTrust", href: `/${locale}` }, ...speciesCrumb, { label: breed.name[locale] }]} />
      <div className="max-w-[1760px] mx-auto px-4 sm:px-10 lg:px-20 py-10">
        {traits.length > 0 && <ul className="flex flex-wrap gap-2 mb-8">{traits.map((trait) => <li key={trait} className="badge badge-neutral">{trait}</li>)}</ul>}
        {listings.length === 0 ? <EmptyState title={t("none")} action={{ href: `/${locale}/search`, label: t("browse") }} />
          : <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">{listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div>}
      </div>
    </div>
  );
}
