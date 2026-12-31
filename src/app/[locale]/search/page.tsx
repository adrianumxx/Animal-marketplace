import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { SearchResults } from "@/components/marketplace/search-results";
import { safeDealMode } from "@/lib/payments";
import { getCities } from "@/lib/public-data";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "browse" });
  return { title: t("heading") };
}

export default async function SearchPage() {
  const cities = await getCities();
  return <Suspense><SearchResults cities={cities} guarantee={safeDealMode() !== "off"} /></Suspense>;
}
