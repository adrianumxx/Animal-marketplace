import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Check } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { sellerPlan, tierLabel } from "@/lib/plans";
import { formatPrice } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }> };
const PAID_TIERS = [1, 2];
const CENTS = 100;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "pricing" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function PricingPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pricing" });
  return (
    <div className="min-h-screen bg-[var(--t-bg)]">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <div className="max-w-[1100px] mx-auto px-4 sm:px-10 py-12 grid lg:grid-cols-[1.2fr_1fr] gap-10">
        <section className="rounded-2xl border border-[var(--color-accent)] bg-[var(--t-surface)] p-6 sm:p-8">
          <p className="text-sm font-semibold text-[var(--t-teal-text)]">{t("now")}</p>
          <h2 className="text-2xl font-bold text-[var(--t-text)] mt-1">{t("freeName")}</h2>
          <p className="text-5xl font-bold text-[var(--t-text)] tabular-nums my-5">{formatPrice(0, locale)}</p>
          <ul className="space-y-3 mb-8">{(["f1", "f2", "f3"] as const).map((key) => <li key={key} className="flex gap-3 text-[var(--t-text-secondary)]"><Check size={18} aria-hidden className="shrink-0 mt-0.5 text-[var(--t-teal-text)]" /> {t(key)}</li>)}</ul>
          <Link href={`/${locale}/become-a-seller`} className="btn-primary inline-flex">{t("cta")}</Link>
        </section>
        <section>
          <h2 className="font-bold text-[var(--t-text)]">{t("later")}</h2>
          <p className="text-[var(--t-text-secondary)] mt-2 mb-5">{t("laterText")}</p>
          <ul className="divide-y divide-[var(--t-border)] border-y border-[var(--t-border)]">
            {PAID_TIERS.map((tier) => (
              <li key={tier} className="py-4 flex items-center justify-between gap-4">
                <div><h3 className="font-bold text-[var(--t-text)]">{tierLabel("seller", tier)}</h3><p className="text-sm text-[var(--t-text-secondary)]">{t("boosts", { count: sellerPlan(tier).boosts })}</p></div>
                <p className="text-right text-sm text-[var(--t-text-muted)]">{t("planned")}<span className="block font-bold text-[var(--t-text)] tabular-nums">{formatPrice(sellerPlan(tier).monthly * CENTS, locale)}</span></p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
