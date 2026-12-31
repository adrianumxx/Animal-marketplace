"use client";

import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { DealItem } from "@/components/deals/deal-item";
import { TestNotice } from "@/components/deals/test-notice";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadState } from "@/components/ui/load-state";
import { useLoad } from "@/hooks/use-load";
import { useSendReview } from "@/hooks/use-send-review";
import { api, type DealEntry } from "@/lib/api-client";

const loadDeals = () => api.deals.list();

export function Deals() {
  const t = useTranslations("deal");
  const locale = useLocale();
  const sendReview = useSendReview();
  const { data, failed, reload } = useLoad(loadDeals);
  if (!data) return <LoadState failed={failed} onRetry={reload} />;

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      toast.success(t("saved"));
    } catch (error) {
      toast.error((error as Error).message);
    }
    await reload();
  };
  const list = (title: string, deals: DealEntry[]) => deals.length > 0 && (
    <section className="mt-8">
      <h2 className="text-lg font-bold text-[var(--t-text)]">{title}</h2>
      <ul className="divide-y divide-[var(--t-border)]">
        {deals.map((deal) => (
          <DealItem key={deal.id} deal={deal} onAct={(action, note, remedy) => run(() => api.deals.act(deal.id, action, note, remedy))}
            onReview={async (review) => { if (deal.review_target && (await sendReview(deal.review_target, review))) await reload(); }} />
        ))}
      </ul>
    </section>
  );
  const empty = data.buying.length + data.selling.length === 0;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10">
      <h1 className="text-2xl font-bold text-[var(--t-text)]">{t("title")}</h1>
      <p className="text-[var(--t-text-secondary)] mt-2 mb-6 max-w-prose">{t(data.enabled ? "intro" : "off")}</p>
      {data.enabled && <TestNotice text={t("test")} />}
      {list(t("selling"), data.selling)}
      {list(t("buying"), data.buying)}
      {empty && data.enabled && <div className="mt-8"><EmptyState title={t("empty")} hint={t("emptyHint")} action={{ href: `/${locale}/search`, label: t("browse") }} /></div>}
    </div>
  );
}
