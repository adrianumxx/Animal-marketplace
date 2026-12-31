"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api, type BuyerNoteEntry } from "@/lib/api-client";

export function BuyerNoteBox({ buyerEmail }: { buyerEmail: string }) {
  const t = useTranslations("dash");
  const [notes, setNotes] = useState<BuyerNoteEntry[] | null>(null);
  const [draft, setDraft] = useState("");

  const load = (open: boolean) => {
    if (!open || notes) return;
    api.buyerNotes.list(buyerEmail).then((r) => setNotes(r.notes)).catch((error: Error) => toast.error(error.message));
  };
  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    try {
      const { note } = await api.buyerNotes.create({ buyer_email: buyerEmail, body: draft.trim() });
      setNotes((all) => [note, ...(all ?? [])]);
      setDraft("");
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <details className="mt-3" onToggle={(e) => load(e.currentTarget.open)}>
      <summary className="cursor-pointer text-sm font-semibold text-[var(--t-text-secondary)] py-2">{t("notes")}</summary>
      <ul className="space-y-2 mb-3">{notes?.map((note) => <li key={note.id} className="text-sm text-[var(--t-text-secondary)] bg-[var(--t-fill)] rounded-lg px-3 py-2">{note.body}</li>)}</ul>
      <form onSubmit={add} className="flex gap-2 max-w-lg">
        <input aria-label={t("addNote")} placeholder={t("addNote")} value={draft} onChange={(e) => setDraft(e.target.value)} className="input-dark flex-1 min-w-0" />
        <button type="submit" disabled={!draft.trim()} className="btn-secondary disabled:opacity-50">{t("add")}</button>
      </form>
    </details>
  );
}
