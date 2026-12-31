"use client";

import { useTranslations } from "next-intl";
import { ReviewForm, type ReviewInput } from "@/components/reviews/review-form";
import { LoadState } from "@/components/ui/load-state";
import { ReviewList } from "@/components/ui/review-list";
import { useLoad } from "@/hooks/use-load";
import { useSendReview } from "@/hooks/use-send-review";
import { api } from "@/lib/api-client";
import { targetKey, type ReviewTarget } from "@/lib/review-rules";

const loadReviews = () => api.reviews.mine();

export function MyReviews() {
  const t = useTranslations("reviews");
  const sendReview = useSendReview();
  const { data, failed, reload } = useLoad(loadReviews);
  if (!data) return <LoadState failed={failed} onRetry={reload} />;
  const send = async (target: ReviewTarget, review: ReviewInput) => { if (await sendReview(target, review)) await reload(); };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10">
      <h1 className="text-2xl font-bold text-[var(--t-text)]">{t("title")}</h1>
      <p className="text-[var(--t-text-secondary)] mt-2 max-w-prose">{t("intro")}</p>
      <section className="my-8">
        <h2 className="text-lg font-bold text-[var(--t-text)]">{t("toWrite")}</h2>
        {data.to_write.length === 0 && <p className="mt-2 text-sm text-[var(--t-text-secondary)]">{t("nothingToWrite")}</p>}
        <ul className="divide-y divide-[var(--t-border)]">
          {data.to_write.map(({ target, name, title }) => (
            <li key={targetKey(target)} className="py-5">
              <p className="font-bold text-[var(--t-text)]">{name || t("client")}</p>
              <p className="text-sm text-[var(--t-text-secondary)]">{title || t("visit")}</p>
              {"client_id" in target && <p className="mt-1 text-sm text-[var(--t-text-secondary)] max-w-prose">{t("clientPrivacy")}</p>}
              <ReviewForm label={t("write")} onSubmit={(review) => send(target, review)} />
            </li>
          ))}
        </ul>
      </section>
      <ReviewList reviews={data.received} title={t("received")} />
    </div>
  );
}
