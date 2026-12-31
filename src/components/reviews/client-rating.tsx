import { useTranslations } from "next-intl";

/** What other sellers, shelters and vets think of this client. */
export function ClientRating({ rating, count }: { rating: number; count: number }) {
  const t = useTranslations("reviews");
  return <p className="text-sm text-[var(--t-text-secondary)]">{count ? t("clientRating", { rating: rating.toFixed(1), count }) : t("clientNew")}</p>;
}
