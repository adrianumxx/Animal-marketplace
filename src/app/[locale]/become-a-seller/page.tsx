import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { StartSelling } from "@/components/dashboard/start-selling";
import { PageHeader } from "@/components/ui/page-header";

type Props = { params: Promise<{ locale: string }> };
const STEPS = ["s1", "s2", "s3"] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "join" });
  return { title: t("title"), description: t("text") };
}

export default async function BecomeASellerPage({ params }: Props) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "join" });
  return (
    <div className="min-h-screen bg-[var(--t-bg)]">
      <PageHeader title={t("title")} subtitle={t("text")} />
      <div className="max-w-[1760px] mx-auto px-4 sm:px-10 lg:px-20 py-12">
        <ol className="grid md:grid-cols-3 gap-8 mb-10">
          {STEPS.map((step, index) => (
            <li key={step} className="border-t-2 border-[var(--color-accent)] pt-5">
              <p className="text-sm font-bold text-[var(--t-accent-text)] tabular-nums">{index + 1}</p>
              <h2 className="text-lg font-bold text-[var(--t-text)] mt-1">{t(step)}</h2>
              <p className="text-[var(--t-text-secondary)] mt-2">{t(`${step}d`)}</p>
            </li>
          ))}
        </ol>
        <StartSelling />
      </div>
    </div>
  );
}
