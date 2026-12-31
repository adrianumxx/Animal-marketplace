import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { VetDashboard } from "@/components/dashboard/vet-dashboard";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "dash" });
  return { title: t("vet"), robots: { index: false } };
}

export default function Page() {
  return <VetDashboard />;
}
