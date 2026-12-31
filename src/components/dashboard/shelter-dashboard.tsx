"use client";

import { useLocale, useTranslations } from "next-intl";
import { ListingManager } from "@/components/dashboard/listing-manager";
import { ProfileForm } from "@/components/dashboard/profile-form";
import { Requests } from "@/components/dashboard/requests";
import { DashboardShell, Stats } from "@/components/dashboard/shell";
import { DealsLink } from "@/components/deals/deals-link";
import { LoadState } from "@/components/ui/load-state";
import { useLoad } from "@/hooks/use-load";
import { api } from "@/lib/api-client";

const FIELDS = ["organization_name", "bio_en", "location_city", "phone", "website_url"];
const MAX_LISTINGS = 50;

async function loadShelter() {
  const summary = await api.shelterDash.me();
  const [{ listings }, deals] = await Promise.all([api.listings.search({ shelter_id: summary.profile.id, page_size: MAX_LISTINGS }), api.deals.list()]);
  return { ...summary, listings, deals };
}

export function ShelterDashboard() {
  const t = useTranslations("dash");
  const locale = useLocale();
  const { data, failed, reload } = useLoad(loadShelter);
  if (!data) return <LoadState failed={failed} onRetry={reload} />;
  const { profile, stats, listings, requests } = data;
  const status = String(profile.verification_status ?? "pending");
  const initial = { ...Object.fromEntries([...FIELDS, "cover_url"].map((key) => [key, String(profile[key] ?? "")])), bio_en: profile.bio?.en ?? "" };

  return (
    <DashboardShell extra={<DealsLink deals={data.deals} />} title={profile.organization_name ?? ""} subtitle={t("shelter")} status={status} publicHref={`/${locale}/shelters/${profile.slug}`} tabs={[
      { id: "animals", label: t("tabAnimals"), content: (
        <>
          <Stats items={[{ label: t("active"), value: stats.active }, { label: t("status_adopted"), value: stats.adopted }, { label: t("requests"), value: stats.requests }]} />
          <ListingManager kind="adoption" listings={listings} canPublish={status === "verified"} onChanged={reload} />
        </>
      ) },
      { id: "requests", label: t("tabRequests"), content: <Requests items={requests.map((r) => ({ id: r.id, name: r.buyer_name, email: r.buyer_email, text: r.message, listing_title: r.listing_title, created_at: r.created_at }))} /> },
      { id: "profile", label: t("tabProfile"), content: <ProfileForm fields={FIELDS} requiredField="organization_name" photoField="cover_url" initial={initial} onSave={async (values) => { await api.shelterDash.update(values); await reload(); }} /> },
    ]} />
  );
}
