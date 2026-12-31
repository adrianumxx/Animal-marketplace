import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Directory, type DirectoryEntry } from "@/components/marketplace/directory";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getVerifiedShelters } from "@/lib/public-data";

type Props = { params: Promise<{ locale: string }> };
type Row = Record<string, unknown>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "directory" });
  return { title: t("sheltersTitle") };
}

export default async function SheltersPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "directory" });
  const entries = ((await getVerifiedShelters()) as Row[]).map((row): DirectoryEntry => ({
    id: String(row.id), name: String(row.organization_name ?? ""), href: `/${locale}/shelters/${row.slug}`,
    city: String(row.location_city ?? ""), country: String(row.location_country ?? ""),
    rating: Number(row.rating ?? 0), reviews: Number(row.review_count ?? 0), photo: (row.cover_url as string) || undefined,
    tags: [], features: [],
  }));

  return (
    <div className="min-h-screen bg-[var(--t-bg)]">
      <PageHeader title={t("sheltersTitle")} subtitle={entries.length ? t("sheltersCount", { count: entries.length }) : undefined} crumbs={[{ label: "PawTrust", href: `/${locale}` }, { label: t("sheltersTitle") }]} />
      <div className="max-w-[1760px] mx-auto px-4 sm:px-10 lg:px-20 py-10">
        {entries.length === 0 ? <EmptyState title={t("sheltersEmpty")} hint={t("emptyHint")} action={{ href: `/${locale}/register?role=shelter`, label: t("sheltersJoin") }} /> : <Directory entries={entries} />}
      </div>
    </div>
  );
}
