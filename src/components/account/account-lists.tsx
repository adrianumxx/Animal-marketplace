"use client";

import Link from "next/link";
import { Bell, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { MiniCard, miniFromEntry, type MiniListing } from "@/components/marketplace/mini-card";
import { EmptyState } from "@/components/ui/empty-state";
import type { FavoriteEntry, InquiryEntry, SavedSearchEntry } from "@/lib/api-client";

const ICON_BUTTON = "w-10 h-10 shrink-0 rounded-full flex items-center justify-center bg-[var(--t-surface)] border border-[var(--t-border-hover)] text-[var(--t-text)] hover:text-[var(--t-accent-text)]";

export function AnimalsTab({ entries, empty, onRemove, onClear }: { entries: FavoriteEntry[]; empty: string; onRemove?: (id: string) => void; onClear?: () => void }) {
  const t = useTranslations("account");
  const locale = useLocale();
  const items = entries.map((entry) => miniFromEntry(entry, locale)).filter((item): item is MiniListing => item !== null);
  if (items.length === 0) return <EmptyState title={empty} action={{ href: `/${locale}/search`, label: t("browseListings") }} />;
  return (
    <>
      {onClear && <button type="button" onClick={onClear} className="btn-secondary text-sm mb-4">{t("clearHistory")}</button>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {items.map((item) => <MiniCard key={item.id} item={item} action={onRemove && <button type="button" onClick={() => onRemove(item.id)} aria-label={t("removeFavorite", { name: item.name })} className={ICON_BUTTON}><Trash2 size={16} /></button>} />)}
      </div>
    </>
  );
}

export function SearchesTab({ items, onRemove }: { items: SavedSearchEntry[]; onRemove: (id: string) => void }) {
  const t = useTranslations("account");
  const locale = useLocale();
  if (items.length === 0) return <EmptyState title={t("noSearches")} action={{ href: `/${locale}/search`, label: t("runSearch") }} />;
  return (
    <ul className="divide-y divide-[var(--t-border)] border-y border-[var(--t-border)]">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-4 py-3">
          <Link href={`/${locale}/search?${new URLSearchParams(item.params)}`} className="min-w-0 flex-1 py-1">
            <span className="block font-bold text-sm text-[var(--t-text)] truncate">{item.name}</span>
            <span className="flex items-center gap-2 text-sm text-[var(--t-text-secondary)]">{Object.values(item.params).join(" · ") || t("allAnimals")}{item.alert && <span className="inline-flex items-center gap-1"><Bell size={13} aria-hidden /> {t("alertsOn")}</span>}</span>
          </Link>
          <button type="button" onClick={() => onRemove(item.id)} aria-label={t("removeSearch", { name: item.name })} className={ICON_BUTTON}><Trash2 size={16} /></button>
        </li>
      ))}
    </ul>
  );
}

export function InquiriesTab({ items }: { items: InquiryEntry[] }) {
  const t = useTranslations("account");
  const td = useTranslations("dash");
  const locale = useLocale();
  if (items.length === 0) return <EmptyState title={t("noInquiries")} action={{ href: `/${locale}/search`, label: t("browseListings") }} />;
  return (
    <>
      <Link href={`/${locale}/messages`} className="btn-primary inline-flex mb-5">{td("openInbox")}</Link>
      <ul className="divide-y divide-[var(--t-border)] border-y border-[var(--t-border)]">
        {items.map((item) => (
          <li key={item._id} className="py-4">
            <div className="flex justify-between gap-4 text-sm"><p className="font-bold text-[var(--t-text)]">{miniFromEntry(item, locale)?.name ?? ""}</p><time dateTime={item.created_at} className="text-[var(--t-text-muted)]">{new Date(item.created_at).toLocaleDateString(locale)}</time></div>
            <p className="text-sm text-[var(--t-text-secondary)] mt-1 max-w-prose">{item.message}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
