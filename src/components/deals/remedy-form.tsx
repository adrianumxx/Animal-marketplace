"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Field } from "@/components/ui/field";
import { useSubmit } from "@/hooks/use-submit";
import { REMEDIES, type Remedy } from "@/lib/deal-rules";

const MAX_TEXT = 2000;

/** A health problem found after the handover: what the vet saw, and what the buyer would like. */
export function RemedyForm({ onSubmit }: { onSubmit: (note: string, remedy: Remedy) => Promise<void> }) {
  const t = useTranslations("guarantee");
  const [remedy, setRemedy] = useState<Remedy>(REMEDIES[0]);
  const [note, setNote] = useState("");
  const { busy, run } = useSubmit();
  return (
    <details>
      <summary className="cursor-pointer min-h-10 inline-flex items-center text-sm font-semibold text-[var(--t-text)] underline underline-offset-4">{t("report")}</summary>
      <form onSubmit={run(() => onSubmit(note, remedy))} className="space-y-3 mt-3 max-w-prose">
        <p className="text-sm text-[var(--t-text-secondary)]">{t("urgent")}</p>
        <Field label={t("remedyLabel")}>
          <select className="input-dark w-full" value={remedy} onChange={(event) => setRemedy(event.target.value as Remedy)}>
            {REMEDIES.map((value) => <option key={value} value={value}>{t(`remedy_${value}`)}</option>)}
          </select>
        </Field>
        <Field label={t("vetLabel")} hint={t("vetHint")} required>
          <textarea rows={4} maxLength={MAX_TEXT} className="input-dark w-full h-28 py-3" value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <button type="submit" disabled={busy || !note.trim()} className="btn-primary disabled:opacity-60">{t("send")}</button>
      </form>
    </details>
  );
}
