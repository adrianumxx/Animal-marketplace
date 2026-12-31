"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ReviewForm, type ReviewInput } from "@/components/reviews/review-form";
import { useSendReview } from "@/hooks/use-send-review";
import { currentLoginPath } from "@/lib/return-to";

/** Lets a client review a clinic even when the visit was arranged outside PawTrust. */
export function VetReview({ vetId }: { vetId: string }) {
  const t = useTranslations("reviews");
  const locale = useLocale();
  const router = useRouter();
  const sendReview = useSendReview();
  const [sent, setSent] = useState(false);

  const submit = async (review: ReviewInput) => {
    if (!localStorage.getItem("pt_token")) return router.push(currentLoginPath(locale));
    if (!(await sendReview({ vet_id: vetId }, review))) return;
    setSent(true);
    router.refresh();
  };
  return (
    <div className="mb-5 pb-5 border-b border-[var(--t-border)]">
      <p className="text-sm text-[var(--t-text-secondary)] max-w-prose">{t("vetHow")}</p>
      {sent ? <p role="status" className="mt-2 text-sm font-semibold text-[var(--t-text)]">{t("thanks")}</p> : <ReviewForm label={t("writeVet")} onSubmit={submit} />}
    </div>
  );
}
