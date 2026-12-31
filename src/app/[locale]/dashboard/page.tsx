import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SellerDashboard } from "@/components/dashboard/seller-dashboard";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "dash" });
  return { title: t("seller"), robots: { index: false } };
}

export default function Page() {
  return <SellerDashboard />;
}
