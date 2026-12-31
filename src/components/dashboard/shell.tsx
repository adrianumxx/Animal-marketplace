"use client";

import Link from "next/link";
import * as Tabs from "@radix-ui/react-tabs";
import { useLocale, useTranslations } from "next-intl";
import { Info } from "lucide-react";

interface ShellProps {
  title: string; subtitle: string; status?: string; publicHref?: string; extra?: React.ReactNode;
  tabs: { id: string; label: string; content: React.ReactNode }[];
}

export function DashboardShell({ title, subtitle, status, publicHref, extra, tabs }: ShellProps) {
  const t = useTranslations("dash");
  const tr = useTranslations("reviews");
  const locale = useLocale();
  const verified = status === "verified";
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--t-text)]">{title}</h1>
          <p className="text-sm text-[var(--t-text-secondary)]">{subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {extra}
          <Link href={`/${locale}/reviews`} className="btn-secondary text-sm">{tr("title")}</Link>
          {verified && publicHref && <Link href={publicHref} className="btn-secondary text-sm">{t("publicProfile")}</Link>}
        </div>
      </div>
      {!verified && <p className="flex gap-3 rounded-xl border border-[var(--t-border-hover)] bg-[var(--t-surface)] p-4 mb-6 text-sm text-[var(--t-text)]"><Info size={18} aria-hidden className="shrink-0 text-[var(--t-gold-text)]" /> {t(status === "rejected" ? "rejected" : "pending")}</p>}
      <Tabs.Root defaultValue={tabs[0].id}>
        <Tabs.List className="flex gap-1 overflow-x-auto border-b border-[var(--t-border)] mb-6">
          {tabs.map((tab) => (
            <Tabs.Trigger key={tab.id} value={tab.id} className="min-h-11 px-4 text-sm font-semibold whitespace-nowrap border-b-2 border-transparent text-[var(--t-text-secondary)] hover:text-[var(--t-text)] data-[state=active]:border-[var(--color-accent)] data-[state=active]:text-[var(--t-text)]">{tab.label}</Tabs.Trigger>
          ))}
        </Tabs.List>
        {tabs.map((tab) => <Tabs.Content key={tab.id} value={tab.id}>{tab.content}</Tabs.Content>)}
      </Tabs.Root>
    </div>
  );
}

export function Stats({ items }: { items: { label: string; value: number }[] }) {
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-3 mb-6">
      {items.map(({ label, value }) => <div key={label}><dt className="text-sm text-[var(--t-text-secondary)]">{label}</dt><dd className="text-2xl font-bold text-[var(--t-text)] tabular-nums">{value}</dd></div>)}
    </dl>
  );
}
