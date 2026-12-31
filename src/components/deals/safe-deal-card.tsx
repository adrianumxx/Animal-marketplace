import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ShieldCheck } from "lucide-react";
import { GuaranteeOffer } from "@/components/deals/guarantee-offer";
import { ReserveButton } from "@/components/deals/reserve-button";
import { TestNotice } from "@/components/deals/test-notice";
import { dealAmounts, type DealKind } from "@/lib/deal-rules";
import { listingDealState } from "@/lib/deals";
import { loginPath } from "@/lib/return-to";
import { formatPrice } from "@/lib/utils";

interface Props { listingId: string; kind: DealKind; price: number; guarantee: boolean; userId: string | null; locale: string }

/** The protected payment offer on a listing. Render it only while Safe Deal is on. */
export async function SafeDealCard({ listingId, kind, price, guarantee, userId, locale }: Props) {
  const [t, state] = await Promise.all([getTranslations({ locale, namespace: "deal" }), listingDealState(listingId, userId)]);
  if (state.own) return null;
  const { deposit } = dealAmounts(kind, price);
  const amount = formatPrice(deposit, locale);
  const adoption = kind === "adoption";
  const label = t(adoption ? "askAdopt" : "askReserve");

  return (
    <section className="rounded-2xl border border-[var(--t-teal-text)] bg-[var(--t-surface)] p-6 space-y-4">
      <h2 className="flex items-center gap-2 font-bold text-[var(--t-text)]"><ShieldCheck size={20} aria-hidden className="text-[var(--t-teal-text)]" /> {t("name")}</h2>
      <p className="text-sm text-[var(--t-text-secondary)]">{adoption ? t("offerAdoption", { amount }) : t("offerSale", { amount, rest: formatPrice(price - deposit, locale) })}</p>
      {guarantee && <GuaranteeOffer />}
      <TestNotice text={t("test")} />
      {state.mine ? <Link href={`/${locale}/deals`} className="btn-primary w-full inline-flex justify-center">{t("viewMine")}</Link>
        : state.reserved ? <p className="font-semibold text-[var(--t-text)]">{t("reserved")}</p>
        : userId ? <ReserveButton listingId={listingId} label={label} />
        : <Link href={loginPath(locale, `/${locale}/listings/${listingId}`)} className="btn-primary w-full inline-flex justify-center">{t("signIn")}</Link>}
    </section>
  );
}
