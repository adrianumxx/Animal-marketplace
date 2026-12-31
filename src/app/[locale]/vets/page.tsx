import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Directory, type DirectoryEntry } from "@/components/marketplace/directory";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getVerifiedVets } from "@/lib/public-data";

type Props = { params: Promise<{ locale: string }> };
type Row = Record<string, unknown>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "directory" });
  return { title: t("vetsTitle") };
}

export default async function VetsPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "directory" });
  const tv = await getTranslations({ locale, namespace: "vet" });
  const entries = ((await getVerifiedVets()) as Row[]).map((row): DirectoryEntry => ({
    id: String(row.id), name: String(row.business_name ?? ""), href: `/${locale}/vets/${row.slug}`,
    city: String(row.location_city ?? ""), country: String(row.location_country ?? ""),
    rating: Number(row.rating ?? 0), reviews: Number(row.review_count ?? 0), photo: (row.avatar_url as string) || undefined,
    tags: (row.specializations as string[]) ?? [],
    features: [row.booking_url && t("bookable"), row.telemedicine && tv("telemedicine"), row.accepts_new_patients && tv("acceptingPatients")].filter((feature): feature is string => Boolean(feature)),
  }));

  return (
    <div className="min-h-screen bg-[var(--t-bg)]">
      <PageHeader title={t("vetsTitle")} crumbs={[{ label: "PawTrust", href: `/${locale}` }, { label: t("vetsTitle") }]} />
      <div className="max-w-[1760px] mx-auto px-4 sm:px-10 lg:px-20 py-10">
        {entries.length === 0 ? <EmptyState title={t("vetsEmpty")} hint={t("emptyHint")} action={{ href: `/${locale}/register?role=vet`, label: t("vetsJoin") }} /> : <Directory entries={entries} />}
      </div>
    </div>
  );
}
