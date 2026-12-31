import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { VerifyForm } from "@/components/auth/verify-form";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "recover" });
  return { title: t("verifyTitle"), robots: { index: false } };
}

export default function Page() {
  return <VerifyForm />;
}
