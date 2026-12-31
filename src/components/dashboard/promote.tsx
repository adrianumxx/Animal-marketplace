"use client";

import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { TestNotice } from "@/components/deals/test-notice";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { api, type OffersData } from "@/lib/api-client";
import { formatPrice } from "@/lib/utils";

const longDate = (value: string, locale: string) => new Date(value).toLocaleDateString(locale, { dateStyle: "long" });
const isFuture = (value: string | null | undefined): value is string => Boolean(value && new Date(value) > new Date());

function useBuy(onBought: () => Promise<void>) {
  const t = useTranslations("promote");
  const locale = useLocale();
  return async (body: Parameters<typeof api.promotions.buy>[0]) => {
    try {
      const { until } = await api.promotions.buy(body);
      toast.success(t("bought", { date: longDate(until, locale) }));
      await onBought();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };
}

export function PromoteListing({ id, title, until, offers, onBought }: { id: string; title: string; until?: string | null; offers: OffersData; onBought: () => Promise<void> }) {
  const t = useTranslations("promote");
  const locale = useLocale();
  const buy = useBuy(onBought);
  return (
    <details className="basis-full">
      <summary className="cursor-pointer inline-flex min-h-10 items-center text-sm font-semibold text-[var(--t-accent-text)]">{isFuture(until) ? t("activeUntil", { date: longDate(until, locale) }) : t("open")}</summary>
      <div className="mt-2 max-w-xl space-y-4 rounded-2xl bg-[var(--t-elevated)] p-5">
        <p className="text-sm text-[var(--t-text-secondary)]">{t("text")}</p>
        <div className="flex flex-wrap gap-2">
          {offers.features.map(({ days, price }) => (
            <ConfirmButton key={days} title={t("confirmTitle", { days, price: formatPrice(price, locale) })} text={t("confirmText", { title })} confirmLabel={t("pay", { price: formatPrice(price, locale) })} cancelLabel={t("cancel")} onConfirm={() => buy({ kind: "feature", listing_id: id, days })} className="btn-secondary">
              {t("offer", { days, price: formatPrice(price, locale) })}
            </ConfirmButton>
          ))}
        </div>
        <TestNotice text={t("test")} />
      </div>
    </details>
  );
}

export function VetSubscription({ offers, approved, onBought }: { offers: OffersData; approved: boolean; onBought: () => Promise<void> }) {
  const t = useTranslations("promote");
  const locale = useLocale();
  const buy = useBuy(onBought);
  if (!offers.vet) return null;
  const { days, until } = offers.vet;
  const price = formatPrice(offers.vet.price, locale);
  const status = !approved ? t("vetPending") : isFuture(until) ? t("vetUntil", { date: longDate(until, locale) }) : until ? t("vetEnded") : t("vetOpen");
  return (
    <div className="max-w-xl space-y-5">
      <p className="text-lg font-bold text-[var(--t-text)] text-balance">{status}</p>
      <p className="text-[var(--t-text-secondary)]">{t("vetText", { price, days })}</p>
      {approved && (
        <ConfirmButton title={t("vetConfirm", { days, price })} text={t("vetConfirmText")} confirmLabel={t("pay", { price })} cancelLabel={t("cancel")} onConfirm={() => buy({ kind: "vet" })} className="btn-primary">
          {t("vetAdd", { days, price })}
        </ConfirmButton>
      )}
      <TestNotice text={t("test")} />
    </div>
  );
}
