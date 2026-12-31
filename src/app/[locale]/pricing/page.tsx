import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { ADOPTION_FEE, COMMISSION_RATE } from "@/lib/deal-rules";
import { chargesMode } from "@/lib/payments";
import { FEATURE_OFFERS, VET_SUBSCRIPTION, VET_TRIAL_DAYS } from "@/lib/promotion-rules";
import { formatPrice } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }> };
const PERCENT = 100;
const DAYS_PER_MONTH = 30;
const GROUPS = [
  { key: "seller", href: "become-a-seller" }, { key: "shelter", href: "register?role=shelter" },
  { key: "vet", href: "register?role=vet" }, { key: "buyer", href: "search" },
] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "pricing" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function PricingPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pricing" });
  const values = {
    commission: Math.round(COMMISSION_RATE * PERCENT), adoption: formatPrice(ADOPTION_FEE, locale), feature: formatPrice(FEATURE_OFFERS[0].price, locale),
    days: FEATURE_OFFERS[0].days, vet: formatPrice(VET_SUBSCRIPTION.price, locale), months: Math.round(VET_TRIAL_DAYS / DAYS_PER_MONTH),
  };
  return (
    <div className="min-h-screen bg-[var(--t-bg)]">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <div className="max-w-[1100px] mx-auto px-4 sm:px-10 py-12">
        {chargesMode() === "off" && <p className="mb-8 rounded-xl border border-[var(--t-gold-text)] p-4 text-[var(--t-text)]">{t("notYet")}</p>}
        <dl className="divide-y divide-[var(--t-border-hover)] border-y border-[var(--t-border-hover)]">
          {GROUPS.map(({ key, href }) => (
            <div key={key} className="grid gap-x-10 gap-y-3 py-8 md:grid-cols-[1fr_1.4fr]">
              <dt>
                <span className="block text-lg text-[var(--t-text-secondary)]">{t(`${key}.who`)}</span>
                <span className="mt-1 block text-3xl font-bold text-balance text-[var(--t-text)]">{t(`${key}.price`, values)}</span>
              </dt>
              <dd className="text-[var(--t-text-secondary)]">
                <p className="max-w-prose text-pretty">{t(`${key}.text`, values)}</p>
                <Link href={`/${locale}/${href}`} className="mt-4 inline-flex min-h-11 items-center font-semibold text-[var(--t-accent-text)] hover:underline">{t(`${key}.cta`)}</Link>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
