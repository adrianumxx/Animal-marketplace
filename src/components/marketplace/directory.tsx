"use client";

import { useState } from "react";
import { Photo } from "@/components/ui/photo";
import Link from "next/link";
import { MapPin, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { VerifiedBadge } from "@/components/ui/verified-badge";

export interface DirectoryEntry { id: string; name: string; href: string; city: string; country: string; rating: number; reviews: number; photo?: string; tags: string[]; features: string[] }

const toggleClass = "inline-flex items-center min-h-10 px-4 rounded-full border border-[var(--t-border-hover)] text-sm font-semibold text-[var(--t-text-secondary)] aria-pressed:border-[var(--color-accent)] aria-pressed:text-[var(--t-accent-text)]";
const distinct = (values: string[]) => [...new Set(values.filter(Boolean))].sort();

export function Directory({ entries }: { entries: DirectoryEntry[] }) {
  const t = useTranslations("directory");
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [tag, setTag] = useState("");
  const [features, setFeatures] = useState<string[]>([]);
  const cities = distinct(entries.map((entry) => entry.city));
  const tags = distinct(entries.flatMap((entry) => entry.tags));
  const allFeatures = distinct(entries.flatMap((entry) => entry.features));
  const text = query.trim().toLowerCase();
  const results = entries.filter((entry) => (!city || entry.city === city) && (!tag || entry.tags.includes(tag))
    && features.every((feature) => entry.features.includes(feature)) && `${entry.name} ${entry.city}`.toLowerCase().includes(text));
  const reset = () => { setQuery(""); setCity(""); setTag(""); setFeatures([]); };

  return (
    <>
      <div className="flex flex-wrap gap-3 mb-8">
        <input type="search" aria-label={t("search")} placeholder={t("search")} value={query} onChange={(e) => setQuery(e.target.value)} className="input-dark flex-1 min-w-60" />
        <select aria-label={t("allCities")} value={city} onChange={(e) => setCity(e.target.value)} className="input-dark !w-auto"><option value="">{t("allCities")}</option>{cities.map((name) => <option key={name}>{name}</option>)}</select>
        {tags.length > 0 && <select aria-label={t("allSpecialties")} value={tag} onChange={(e) => setTag(e.target.value)} className="input-dark !w-auto"><option value="">{t("allSpecialties")}</option>{tags.map((name) => <option key={name}>{name}</option>)}</select>}
        {allFeatures.map((feature) => <button key={feature} type="button" aria-pressed={features.includes(feature)} onClick={() => setFeatures((on) => on.includes(feature) ? on.filter((item) => item !== feature) : [...on, feature])} className={toggleClass}>{feature}</button>)}
      </div>
      {results.length === 0 ? <div role="status" className="text-center py-16"><p className="font-bold text-[var(--t-text)] mb-4">{t("noMatch")}</p><button type="button" onClick={reset} className="btn-secondary">{t("reset")}</button></div>
        : <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">{results.map((entry) => <EntryCard key={entry.id} entry={entry} />)}</div>}
    </>
  );
}

function EntryCard({ entry }: { entry: DirectoryEntry }) {
  const t = useTranslations("directory");
  const tc = useTranslations("card");
  return (
    <Link href={entry.href} className="listing-card bg-[var(--t-surface)] rounded-2xl border border-[var(--t-border)] p-6">
      <div className="flex items-center gap-4">
        {entry.photo ? <Photo src={entry.photo} alt="" width={56} height={56} className="w-14 h-14 rounded-xl object-cover shrink-0" />
          : <div aria-hidden className="w-14 h-14 rounded-xl shrink-0 bg-[var(--color-accent-strong)] text-white text-xl font-bold flex items-center justify-center">{entry.name.charAt(0)}</div>}
        <div className="min-w-0"><h2 className="font-bold text-[var(--t-text)] truncate">{entry.name}</h2><VerifiedBadge size="sm" label={tc("verified")} className="mt-1" /></div>
      </div>
      {entry.tags.length > 0 && <div className="flex flex-wrap gap-1.5 mt-4">{entry.tags.map((tag) => <span key={tag} className="badge badge-neutral capitalize">{tag}</span>)}</div>}
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-4 text-sm text-[var(--t-text-secondary)]">
        <span className="flex items-center gap-1.5"><MapPin size={13} aria-hidden />{[entry.city, entry.country].filter(Boolean).join(", ")}</span>
        <span className="flex items-center gap-1.5"><Star size={13} aria-hidden />{entry.reviews ? `${entry.rating.toFixed(1)} · ${t("reviews", { count: entry.reviews })}` : t("noReviews")}</span>
        {entry.features.map((feature) => <span key={feature}>{feature}</span>)}
      </div>
    </Link>
  );
}
