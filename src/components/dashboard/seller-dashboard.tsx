"use client";

import { useLocale, useTranslations } from "next-intl";
import { ListingManager } from "@/components/dashboard/listing-manager";
import { ProfileForm } from "@/components/dashboard/profile-form";
import { Requests } from "@/components/dashboard/requests";
import { DashboardShell, Stats } from "@/components/dashboard/shell";
import { DealsLink } from "@/components/deals/deals-link";
import { LoadState } from "@/components/ui/load-state";
import { useLoad } from "@/hooks/use-load";
import { api, ApiError } from "@/lib/api-client";

const FIELDS = ["business_name", "bio_en", "location_city", "phone", "website_url", "approval_number"];
const MAX_LISTINGS = 50;

async function loadSeller() {
  const { seller_id: id } = await api.auth.me();
  if (!id) throw new ApiError("No seller profile", 404);
  const [{ seller }, summary, { listings }, deals, offers] = await Promise.all([
    api.sellers.get(id), api.sellers.dashboard(id), api.listings.search({ seller_id: id, page_size: MAX_LISTINGS }), api.deals.list(), api.promotions.offers(),
  ]);
  return { id, seller, summary, listings, deals, offers };
}

export function SellerDashboard() {
  const t = useTranslations("dash");
  const locale = useLocale();
  const { data, failed, reload } = useLoad(loadSeller);
  if (!data) return <LoadState failed={failed} onRetry={reload} />;
  const { id, seller, summary, listings } = data;
  const details = seller as unknown as Record<string, unknown>;
  const initial = Object.fromEntries([...FIELDS, "cover_url"].map((key) => [key, String(details[key] ?? "")]));

  return (
    <DashboardShell extra={<DealsLink deals={data.deals} />} title={seller.business_name} subtitle={t("seller")} status={seller.verification_status} publicHref={`/${locale}/breeders/${seller.slug}`} tabs={[
      { id: "listings", label: t("tabListings"), content: (
        <>
          <Stats items={[{ label: t("active"), value: summary.stats.active_listings }, { label: t("views"), value: summary.stats.total_views }, { label: t("requests"), value: summary.stats.total_inquiries }]} />
          <ListingManager kind="sale" listings={listings} offers={data.offers} canPublish={seller.verification_status === "verified"} onChanged={reload} />
        </>
      ) },
      { id: "requests", label: t("tabRequests"), content: <Requests withNotes items={summary.recent_messages.map((m) => ({ id: m.id, name: m.sender_name, email: m.sender_email, text: m.body, listing_title: m.listing_title, created_at: m.created_at }))} /> },
      { id: "profile", label: t("tabProfile"), content: <ProfileForm fields={FIELDS} requiredField="business_name" photoField="cover_url" initial={initial} onSave={async (values) => { await api.sellers.update(id, values); await reload(); }} /> },
    ]} />
  );
}
