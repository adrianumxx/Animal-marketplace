"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Field } from "@/components/ui/field";
import { useSubmit } from "@/hooks/use-submit";

const MAX_TEXT = 2000;
const SUMMARY = "cursor-pointer min-h-10 inline-flex items-center text-sm font-semibold text-[var(--t-text)] underline underline-offset-4";
type Submit<T> = (value: T) => Promise<void>;

const NOTE_TEXT = {
  report: { title: "act_report", label: "problemLabel", hint: "problemHint", send: "sendReport" },
  reply: { title: "act_reply", label: "replyLabel", hint: "replyHint", send: "sendReply" },
} as const;

export function NoteForm({ kind, onSubmit }: { kind: keyof typeof NOTE_TEXT; onSubmit: Submit<string> }) {
  const text = NOTE_TEXT[kind];
  const t = useTranslations("deal");
  const [note, setNote] = useState("");
  const { busy, run } = useSubmit();
  return (
    <details>
      <summary className={SUMMARY}>{t(text.title)}</summary>
      <form onSubmit={run(() => onSubmit(note))} className="space-y-3 mt-3 max-w-prose">
        <Field label={t(text.label)} hint={t(text.hint)} required>
          <textarea rows={4} maxLength={MAX_TEXT} className="input-dark w-full h-28 py-3" value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <button type="submit" disabled={busy || !note.trim()} className="btn-primary disabled:opacity-60">{t(text.send)}</button>
      </form>
    </details>
  );
}
