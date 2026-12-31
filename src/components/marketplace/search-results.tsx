"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Bookmark, Search, SlidersHorizontal } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ListingCard } from "@/components/marketplace/listing-card";
import { DelayedInput, SearchFilterPanel } from "@/components/marketplace/search-filters";
import { useListingSearch } from "@/hooks/use-listing-search";
import { api, type ListingsResponse } from "@/lib/api-client";
import { currentLoginPath } from "@/lib/return-to";
import { pickFilters, toSavedParams, updateFilters, type SearchFilters } from "@/lib/search-params";

const SORTS = [["newest", "newest"], ["price_asc", "priceAsc"], ["price_desc", "priceDesc"], ["most_viewed", "mostViewed"]] as const;
const SKELETON_CARDS = 6;
const GRID = "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5";

export function SearchResults({ cities, guarantee }: { cities: string[]; guarantee: boolean }) {
  const t = useTranslations("browse");
  const tc = useTranslations("home.categories");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const filters = useMemo(() => pickFilters(searchParams.entries()), [searchParams]);
  const { data, error, loading, retry } = useListingSearch(filters);

  const change = useCallback((patch: SearchFilters) => {
    const next = new URLSearchParams(updateFilters(filters, patch)).toString();
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: "page" in patch });
  }, [filters, pathname, router]);

  const save = async () => {
    if (!localStorage.getItem("pt_token")) return router.push(currentLoginPath(locale));
    const species = filters.species && tc.has(filters.species) ? tc(filters.species) : "";
    const name = [filters.q, species, filters.location].filter(Boolean).join(" · ") || t("all");
    try {
      await api.savedSearches.create({ name, params: toSavedParams(filters), alert: true });
      toast.success(t("searchSaved"));
    } catch (cause) {
      toast.error((cause as Error).message);
    }
  };

  const type = filters.type === "adoption" ? "adoption" : "sale";
  const clear = () => router.replace(type === "adoption" ? `${pathname}?type=adoption` : pathname);

  return (
    <div className="max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-20 py-8">
      <h1 className="text-3xl font-black tracking-[-0.02em] text-[var(--t-text)] mb-5">{t("heading")}</h1>
      <div className="flex gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={18} aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--t-text-muted)]" />
          <DelayedInput type="search" aria-label={t("searchLabel")} placeholder={t("placeholder")} value={filters.q ?? ""} onCommit={(q) => change({ q })} className="input-dark w-full !pl-12" />
        </div>
        <button type="button" onClick={() => setShowFilters((open) => !open)} aria-expanded={showFilters} aria-controls="search-filters" className="btn-secondary lg:hidden inline-flex items-center gap-2">
          <SlidersHorizontal size={16} aria-hidden /> {t("filters")}
        </button>
      </div>

      <div className="lg:grid lg:grid-cols-[18rem_1fr] gap-8 items-start">
        <aside id="search-filters" aria-label={t("filters")} className={`${showFilters ? "block" : "hidden"} lg:block lg:sticky lg:top-24 mb-6 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5`}>
          <SearchFilterPanel filters={filters} cities={cities} guarantee={guarantee && type === "sale"} onChange={change} />
          <button type="button" onClick={clear} className="btn-secondary w-full mt-4 text-sm">{t("clear")}</button>
        </aside>

        <section className="min-w-0">
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <div className="inline-flex rounded-full border border-[var(--t-border)] p-1 bg-[var(--t-surface)]">
              {(["sale", "adoption"] as const).map((value) => (
                <button key={value} type="button" aria-pressed={type === value}
                  onClick={() => change({ type: value === "adoption" ? value : "", min_price: "", max_price: "", guarantee: "" })}
                  className={`px-4 min-h-10 rounded-full text-sm font-semibold transition-colors ${type === value ? "bg-[var(--t-text)] text-[var(--t-bg)]" : "text-[var(--t-text-secondary)]"}`}>
                  {t(value === "sale" ? "buy" : "adopt")}
                </button>
              ))}
            </div>
            <p role="status" className="text-sm text-[var(--t-text-secondary)] tabular-nums">{loading ? t("loading") : data ? t("count", { count: data.total }) : ""}</p>
            <div className="flex items-center gap-2 sm:ml-auto">
              <select aria-label={t("sort")} value={filters.sort ?? "newest"} onChange={(e) => change({ sort: e.target.value })} className="input-dark !w-auto text-sm">
                {SORTS.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
              </select>
              <button type="button" onClick={save} aria-label={t("saveSearch")} title={t("saveSearch")} className="btn-secondary !px-3 inline-flex items-center gap-2 text-sm">
                <Bookmark size={16} aria-hidden /> <span className="hidden sm:inline">{t("saveSearch")}</span>
              </button>
            </div>
          </div>
          <Results data={data} error={error} loading={loading} onRetry={retry} onClear={clear} onPage={(page) => change({ page: String(page) })} />
        </section>
      </div>
    </div>
  );
}

function Results({ data, error, loading, onRetry, onClear, onPage }: {
  data: ListingsResponse | null; error: string; loading: boolean;
  onRetry: () => void; onClear: () => void; onPage: (page: number) => void;
}) {
  const t = useTranslations("browse");
  if (error) return <Notice role="alert" title={t("errorTitle")} hint={error} action={t("retry")} onAction={onRetry} />;
  if (!data) return <div aria-hidden className={GRID}>{Array.from({ length: SKELETON_CARDS }, (_, i) => <div key={i} className="skeleton rounded-2xl aspect-[4/5]" />)}</div>;
  if (data.listings.length === 0) return <Notice title={t("emptyTitle")} hint={t("emptyHint")} action={t("clear")} onAction={onClear} />;
  return (
    <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={loading}>
      <div className={GRID}>{data.listings.map((listing, index) => <ListingCard key={listing.id} listing={listing} eager={index < 3} />)}</div>
      {data.total_pages > 1 && (
        <nav aria-label={t("page", { page: data.page, total: data.total_pages })} className="flex items-center justify-center gap-4 mt-10">
          <button type="button" className="btn-secondary disabled:opacity-40" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>{t("previous")}</button>
          <span className="text-sm text-[var(--t-text-secondary)] tabular-nums">{t("page", { page: data.page, total: data.total_pages })}</span>
          <button type="button" className="btn-secondary disabled:opacity-40" disabled={data.page >= data.total_pages} onClick={() => onPage(data.page + 1)}>{t("next")}</button>
        </nav>
      )}
    </div>
  );
}

function Notice({ title, hint, action, onAction, role }: { title: string; hint: string; action: string; onAction: () => void; role?: "alert" }) {
  return (
    <div role={role} className="rounded-2xl border border-dashed border-[var(--t-border-hover)] text-center px-6 py-16">
      <p className="font-bold text-[var(--t-text)] mb-2">{title}</p>
      <p className="text-sm text-[var(--t-text-secondary)] mb-6">{hint}</p>
      <button type="button" onClick={onAction} className="btn-primary">{action}</button>
    </div>
  );
}
