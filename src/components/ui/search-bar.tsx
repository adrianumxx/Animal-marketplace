"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { SPECIES } from "@/components/marketplace/search-filters";

export function SearchBar({ locale }: { locale: string }) {
  const t = useTranslations("browse");
  const tc = useTranslations("home.categories");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [species, setSpecies] = useState("");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const filled = Object.entries({ q: query.trim(), species }).filter(([, value]) => value);
    router.push(`/${locale}/search${filled.length ? `?${new URLSearchParams(filled)}` : ""}`);
  };

  return (
    <form role="search" onSubmit={submit} className="flex flex-col sm:flex-row gap-2 max-w-2xl rounded-2xl border border-[var(--t-border-hover)] bg-[var(--t-surface)] p-2">
      <input type="search" aria-label={t("searchLabel")} placeholder={t("placeholder")} value={query} onChange={(e) => setQuery(e.target.value)} className="input-dark sm:flex-1 min-w-0" />
      <select aria-label={t("species")} value={species} onChange={(e) => setSpecies(e.target.value)} className="input-dark sm:!w-40">
        <option value="">{t("all")}</option>
        {SPECIES.map((slug) => <option key={slug} value={slug}>{tc(slug)}</option>)}
      </select>
      <button type="submit" className="btn-primary inline-flex items-center justify-center gap-2"><Search size={16} aria-hidden /> {t("heading")}</button>
    </form>
  );
}
