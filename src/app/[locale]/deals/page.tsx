import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Deals } from "@/components/deals/deals";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "deal" });
  return { title: t("title"), robots: { index: false } };
}

export default function Page() {
  return <Deals />;
}
