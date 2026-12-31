import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MyReviews } from "@/components/reviews/my-reviews";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "reviews" });
  return { title: t("title"), robots: { index: false } };
}

export default function Page() {
  return <MyReviews />;
}
