"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { GUARANTEE_DAYS } from "@/lib/deal-rules";
import type { SearchFilters } from "@/lib/search-params";

const TYPING_DELAY_MS = 400;
export const SPECIES = ["dogs", "cats", "rabbits", "birds", "horses", "exotic"] as const;
const AGES = [["0", "12"], ["13", "26"], ["27", "52"], ["53", ""]] as const;

interface FilterProps {
  filters: SearchFilters;
  cities: string[];
  guarantee: boolean;
  onChange: (patch: SearchFilters) => void;
}

/** Text field that updates the search once typing pauses. */
export function DelayedInput({ value, onCommit, ...props }: { value: string; onCommit: (value: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);
  if (synced !== value) {
    setSynced(value);
    setDraft(value);
  }
  useEffect(() => {
    if (draft === value) return;
    const timer = setTimeout(() => onCommit(draft), TYPING_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, value, onCommit]);
  return <input {...props} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") onCommit(draft); }} />;
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 min-h-10 cursor-pointer text-sm font-semibold text-[var(--t-text)]">
      {label}
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="w-5 h-5 accent-[var(--color-accent)]" />
    </label>
  );
}

export function SearchFilterPanel({ filters, cities, guarantee, onChange }: FilterProps) {
  const t = useTranslations("browse");
  const tg = useTranslations("guarantee");
  const tc = useTranslations("home.categories");
  const labelClass = "block text-sm font-semibold text-[var(--t-text)] mb-2";
  const age = `${filters.min_age ?? ""}-${filters.max_age ?? ""}`;
  const digits = (value: string) => value.replace(/\D/g, "");

  return (
    <div className="space-y-5">
      <div>
        <label htmlFor="filter-species" className={labelClass}>{t("species")}</label>
        <select id="filter-species" className="input-dark w-full" value={filters.species ?? ""} onChange={(e) => onChange({ species: e.target.value })}>
          <option value="">{t("all")}</option>
          {SPECIES.map((slug) => <option key={slug} value={slug}>{tc(slug)}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="filter-location" className={labelClass}>{t("location")}</label>
        <select id="filter-location" className="input-dark w-full" value={filters.location ?? ""} onChange={(e) => onChange({ location: e.target.value })}>
          <option value="">{t("allBenelux")}</option>
          {cities.map((city) => <option key={city} value={city}>{city}</option>)}
        </select>
      </div>
      {filters.type !== "adoption" && (
        <fieldset>
          <legend className={labelClass}>{t("price")}</legend>
          <div className="grid grid-cols-2 gap-2">
            <DelayedInput inputMode="numeric" aria-label={t("minPrice")} placeholder={t("min")} className="input-dark w-full" value={filters.min_price ?? ""} onCommit={(v) => onChange({ min_price: digits(v) })} />
            <DelayedInput inputMode="numeric" aria-label={t("maxPrice")} placeholder={t("max")} className="input-dark w-full" value={filters.max_price ?? ""} onCommit={(v) => onChange({ max_price: digits(v) })} />
          </div>
        </fieldset>
      )}
      <div>
        <label htmlFor="filter-age" className={labelClass}>{t("age")}</label>
        <select id="filter-age" className="input-dark w-full" value={age} onChange={(e) => { const [min, max] = e.target.value.split("-"); onChange({ min_age: min, max_age: max }); }}>
          <option value="-">{t("anyAge")}</option>
          {AGES.map(([min, max], index) => <option key={min} value={`${min}-${max}`}>{t(`age${index}`)}</option>)}
        </select>
      </div>
      <div className="border-t border-[var(--t-border)] pt-3">
        <Toggle label={t("verifiedOnly")} checked={filters.verified === "true"} onChange={(on) => onChange({ verified: on ? "true" : "" })} />
        {guarantee && <Toggle label={tg("name", { days: GUARANTEE_DAYS })} checked={filters.guarantee === "true"} onChange={(on) => onChange({ guarantee: on ? "true" : "" })} />}
        <Toggle label={t("pedigree")} checked={filters.pedigree === "true"} onChange={(on) => onChange({ pedigree: on ? "true" : "" })} />
      </div>
    </div>
  );
}
