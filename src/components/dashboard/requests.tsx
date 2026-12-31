"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { BuyerNoteBox } from "@/components/dashboard/buyer-note-box";
import { EmptyState } from "@/components/ui/empty-state";

export interface OwnerRequest { id: string; name: string; email: string; text: string; listing_title: string; created_at: string }

export function Requests({ items, withNotes = false }: { items: OwnerRequest[]; withNotes?: boolean }) {
  const t = useTranslations("dash");
  const locale = useLocale();
  if (items.length === 0) return <EmptyState title={t("noRequests")} hint={t("noRequestsHint")} />;
  return (
    <>
      <Link href={`/${locale}/messages`} className="btn-primary inline-flex mb-5">{t("openInbox")}</Link>
      <ul className="divide-y divide-[var(--t-border)] border-y border-[var(--t-border)]">
        {items.map((item) => (
          <li key={item.id} className="py-4">
            <div className="flex justify-between gap-4 text-sm"><p className="font-bold text-[var(--t-text)]">{item.name}</p><time dateTime={item.created_at} className="text-[var(--t-text-muted)]">{new Date(item.created_at).toLocaleDateString(locale)}</time></div>
            <p className="text-sm text-[var(--t-text-muted)]">{item.listing_title}</p>
            <p className="text-sm text-[var(--t-text-secondary)] mt-2 whitespace-pre-line max-w-prose">{item.text}</p>
            {withNotes && item.email && <BuyerNoteBox buyerEmail={item.email} />}
          </li>
        ))}
      </ul>
    </>
  );
}
