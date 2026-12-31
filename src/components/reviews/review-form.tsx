"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Field } from "@/components/ui/field";
import { useSubmit } from "@/hooks/use-submit";

const MAX_TEXT = 2000;
const RATINGS = [5, 4, 3, 2, 1];
export interface ReviewInput { rating: number; body: string }

/** Folded until the person opens it, so a list of them stays short. */
export function ReviewForm({ label, onSubmit }: { label: string; onSubmit: (review: ReviewInput) => Promise<void> }) {
  const t = useTranslations("reviews");
  const [rating, setRating] = useState(RATINGS[0]);
  const [body, setBody] = useState("");
  const { busy, run } = useSubmit();
  return (
    <details>
      <summary className="cursor-pointer min-h-10 inline-flex items-center text-sm font-semibold text-[var(--t-text)] underline underline-offset-4">{label}</summary>
      <form onSubmit={run(() => onSubmit({ rating, body }))} className="space-y-3 mt-3 max-w-prose">
        <Field label={t("rating")}>
          <select className="input-dark w-full" value={rating} onChange={(event) => setRating(Number(event.target.value))}>
            {RATINGS.map((value) => <option key={value} value={value}>{t("stars", { count: value })}</option>)}
          </select>
        </Field>
        <Field label={t("text")}>
          <textarea rows={4} maxLength={MAX_TEXT} className="input-dark w-full h-28 py-3" value={body} onChange={(event) => setBody(event.target.value)} />
        </Field>
        <button type="submit" disabled={busy} className="btn-primary disabled:opacity-60">{t("send")}</button>
      </form>
    </details>
  );
}
