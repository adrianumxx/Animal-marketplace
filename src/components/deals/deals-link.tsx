import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { DealsData } from "@/lib/api-client";

/** Link to the reservations, with how many are waiting for this person. Hidden while Safe Deal is off. */
export function DealsLink({ deals }: { deals: DealsData }) {
  const t = useTranslations("deal");
  const locale = useLocale();
  if (!deals.enabled) return null;
  const waiting = deals.selling.filter((deal) => deal.actions.includes("accept")).length + deals.buying.filter((deal) => deal.actions.includes("pay")).length;
  return <Link href={`/${locale}/deals`} className="btn-secondary text-sm inline-flex">{waiting > 0 ? t("linkWaiting", { count: waiting }) : t("title")}</Link>;
}
