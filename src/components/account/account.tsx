"use client";

import { useState } from "react";
import Link from "next/link";
import * as Tabs from "@radix-ui/react-tabs";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { AnimalsTab, InquiriesTab, SearchesTab } from "@/components/account/account-lists";
import { AccountData, ConfirmEmail } from "@/components/account/account-safety";
import { DealsLink } from "@/components/deals/deals-link";
import { PreferencesForm } from "@/components/account/preferences-form";
import { ImageUploader } from "@/components/ui/image-uploader";
import { LoadState } from "@/components/ui/load-state";
import { useLoad } from "@/hooks/use-load";
import { api, type AppUser } from "@/lib/api-client";

const TABS = [["favorites", "tabFavorites"], ["recent", "tabRecent"], ["searches", "tabSearches"], ["inquiries", "tabInquiries"], ["preferences", "tabPreferences"]] as const;

async function loadAccount() {
  const user = await api.auth.me();
  const [favorites, inquiries, recent, searches, preferences, deals] = await Promise.all([
    api.favorites.list(), api.inquiries.mine(), api.memory.recentlyViewed(), api.savedSearches.list(), api.memory.getPreferences(), api.deals.list(),
  ]);
  return {
    user, favorites: favorites.favorites, inquiries: inquiries.inquiries, recent: recent.recently_viewed,
    searches: searches.saved_searches, preferences: preferences.preferences, deals,
  };
}

export function Account() {
  const t = useTranslations("account");
  const tr = useTranslations("reviews");
  const locale = useLocale();
  const photoLabel = useTranslations("dash")("photo");
  const { data, failed, reload, setData } = useLoad(loadAccount);
  if (!data) return <LoadState failed={failed} onRetry={reload} />;
  const { user } = data;

  /** Runs the change on the server first, so the page never shows something that was not saved. */
  const change = async (action: () => Promise<unknown>, next: Partial<typeof data>) => {
    try {
      await action();
      setData((current) => (current ? { ...current, ...next } : current));
    } catch {
      toast.error(t("undo"));
    }
  };

  const content = {
    favorites: <AnimalsTab entries={data.favorites} empty={t("noFavorites")} onRemove={(id) => change(() => api.favorites.remove(id), { favorites: data.favorites.filter((f) => f.listing_id?._id !== id) })} />,
    recent: <AnimalsTab entries={data.recent} empty={t("nothingViewed")} onClear={() => change(() => api.memory.clearRecent(), { recent: [] })} />,
    searches: <SearchesTab items={data.searches} onRemove={(id) => change(() => api.savedSearches.remove(id), { searches: data.searches.filter((s) => s.id !== id) })} />,
    inquiries: <InquiriesTab items={data.inquiries} />,
    preferences: <PreferencesForm initial={data.preferences} />,
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-10">
      <h1 className="text-2xl font-bold text-[var(--t-text)]">{user.full_name || user.email}</h1>
      <p className="text-[var(--t-text-secondary)] mb-6">{user.email}</p>
      <ImageUploader variant="avatar" label={photoLabel} value={user.avatar_url} onChange={(avatar_url) => change(() => api.auth.updateProfile({ avatar_url }), { user: { ...user, avatar_url } })} />
      {user.email_verified === false && <ConfirmEmail email={user.email} />}
      <div className="mt-6 flex flex-wrap gap-2"><DealsLink deals={data.deals} /><Link href={`/${locale}/reviews`} className="btn-secondary text-sm inline-flex">{tr("title")}</Link></div>
      <Roles user={user} onChanged={reload} />
      <Tabs.Root defaultValue="favorites">
        <Tabs.List className="flex gap-1 overflow-x-auto border-b border-[var(--t-border)] mb-6">
          {TABS.map(([id, label]) => <Tabs.Trigger key={id} value={id} className="min-h-11 px-4 text-sm font-semibold whitespace-nowrap border-b-2 border-transparent text-[var(--t-text-secondary)] hover:text-[var(--t-text)] data-[state=active]:border-[var(--color-accent)] data-[state=active]:text-[var(--t-text)]">{t(label)}</Tabs.Trigger>)}
        </Tabs.List>
        {TABS.map(([id]) => <Tabs.Content key={id} value={id}>{content[id]}</Tabs.Content>)}
      </Tabs.Root>
      <AccountData />
    </div>
  );
}

function Roles({ user, onChanged }: { user: AppUser; onChanged: () => Promise<void> }) {
  const t = useTranslations("account");
  const tm = useTranslations("menu");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const has = (capability: string) => Boolean(user.capabilities?.includes(capability));
  const areas = [
    has("seller") && ["dashboard", t("sellerDashboard")], has("shelter") && ["dashboard/shelter", tm("shelterDashboard")],
    has("vet") && ["dashboard/vet", tm("vetDashboard")], user.role === "admin" && ["admin", t("adminPanel")],
  ].filter((area): area is string[] => Boolean(area));
  const offers = [
    !has("seller") && !has("vet") && { label: t("becomeSeller"), body: { capability: "seller" as const, breeder: false } },
    !has("seller") && !has("vet") && { label: t("becomeBreeder"), body: { capability: "seller" as const, breeder: true } },
    !has("shelter") && { label: t("registerShelter"), body: { capability: "shelter" as const } },
    !has("seller") && !has("vet") && { label: t("createVet"), body: { capability: "vet" as const } },
  ].filter((offer) => offer !== false);

  const become = async (body: Parameters<typeof api.account.become>[0]) => {
    setBusy(true);
    try {
      await api.account.become(body);
      toast.success(t("becameOk"));
      await onChanged();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="my-8 space-y-4">
      {areas.length > 0 && <div><h2 className="font-bold text-[var(--t-text)] mb-3">{t("yourArea")}</h2><div className="flex flex-wrap gap-2">{areas.map(([path, label]) => <Link key={path} href={`/${locale}/${path}`} className="btn-primary text-sm">{label}</Link>)}</div></div>}
      {offers.length > 0 && (
        <details className="rounded-xl border border-[var(--t-border)] px-4">
          <summary className="cursor-pointer py-3 text-sm font-semibold text-[var(--t-text)]">{t("offers")}</summary>
          <div className="flex flex-wrap gap-2 pb-4">{offers.map(({ label, body }) => <button key={label} type="button" disabled={busy} onClick={() => become(body)} className="btn-secondary text-sm disabled:opacity-60">{label}</button>)}</div>
        </details>
      )}
    </div>
  );
}
