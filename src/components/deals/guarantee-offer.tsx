import { useTranslations } from "next-intl";
import { HeartPulse } from "lucide-react";
import { GUARANTEE_DAYS } from "@/lib/deal-rules";

/** What the seller promises, in the same words for the buyer and in the listing form. */
export function GuaranteeTerms() {
  const t = useTranslations("guarantee");
  return (
    <div className="text-sm text-[var(--t-text-secondary)] space-y-2">
      <p>{t("covers", { days: GUARANTEE_DAYS })}</p>
      <p>{t("excludes")}</p>
      <p>{t("law")}</p>
    </div>
  );
}

export function GuaranteeOffer() {
  const t = useTranslations("guarantee");
  return (
    <div className="border-t border-[var(--t-border)] pt-4">
      <h3 className="flex items-center gap-2 font-bold text-[var(--t-text)]"><HeartPulse size={18} aria-hidden className="text-[var(--t-teal-text)]" /> {t("name", { days: GUARANTEE_DAYS })}</h3>
      <p className="mt-2 text-sm text-[var(--t-text)]">{t("offer")}</p>
      <details className="mt-1">
        <summary className="cursor-pointer min-h-10 inline-flex items-center text-sm font-semibold text-[var(--t-text)] underline underline-offset-4">{t("details")}</summary>
        <GuaranteeTerms />
      </details>
    </div>
  );
}
