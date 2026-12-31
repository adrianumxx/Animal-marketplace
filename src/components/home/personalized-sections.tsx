"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { MiniCard, miniFromEntry, miniFromListing, type MiniListing } from "@/components/marketplace/mini-card";
import { api } from "@/lib/api-client";

const isPresent = (item: MiniListing | null): item is MiniListing => item !== null;

export function PersonalizedSections({ locale }: { locale: string }) {
  const t = useTranslations("home");
  const [rows, setRows] = useState<{ key: "forYou" | "recentlyViewedTitle"; items: MiniListing[] }[]>([]);

  useEffect(() => {
    if (!localStorage.getItem("pt_token")) return;
    // These rows are extra: without them the home page is still complete.
    Promise.all([api.memory.recommended(), api.memory.recentlyViewed()])
      .then(([recommended, recent]) => setRows([
        { key: "forYou", items: recommended.listings.map((listing) => miniFromListing(listing, locale)) },
        { key: "recentlyViewedTitle", items: recent.recently_viewed.map((entry) => miniFromEntry(entry, locale)).filter(isPresent) },
      ]))
      .catch(() => undefined);
  }, [locale]);

  return rows.filter((row) => row.items.length > 0).map(({ key, items }) => (
    <section key={key} className="max-w-[1760px] mx-auto px-4 sm:px-10 lg:px-20 pt-10">
      <h2 className="text-xl font-bold text-[var(--t-text)] mb-4">{t(key)}</h2>
      <div tabIndex={0} role="group" aria-label={t(key)} className="flex gap-4 overflow-x-auto pb-2">
        {items.map((item) => <div key={item.id} className="w-56 shrink-0"><MiniCard item={item} /></div>)}
      </div>
    </section>
  ));
}
