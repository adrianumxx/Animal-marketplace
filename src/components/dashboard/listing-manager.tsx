"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { PromoteListing } from "@/components/dashboard/promote";
import { ListingForm } from "@/components/dashboard/listing-form";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import type { ListingKind } from "@/hooks/use-listing-form";
import { api, type Listing, type OffersData } from "@/lib/api-client";
import { formatPrice } from "@/lib/utils";

const ACTION = "inline-flex items-center min-h-10 px-3 rounded-lg text-sm font-semibold text-[var(--t-text-secondary)] hover:text-[var(--t-text)] hover:bg-[var(--t-fill-strong)]";

interface ManagerProps { kind: ListingKind; listings: Listing[]; canPublish: boolean; offers?: OffersData; onChanged: () => Promise<void> }

export function ListingManager({ kind, listings, canPublish, offers, onChanged }: ManagerProps) {
  const t = useTranslations("dash");
  const [editing, setEditing] = useState<Listing | "new" | null>(null);
  const saved = () => { setEditing(null); void onChanged(); };

  if (editing) return <ListingForm kind={kind} listing={editing === "new" ? undefined : editing} onSaved={saved} onCancel={() => setEditing(null)} />;
  return (
    <>
      {canPublish && <button type="button" onClick={() => setEditing("new")} className="btn-primary mb-5">{t("newListing")}</button>}
      {listings.length === 0 ? <EmptyState title={t("none")} hint={t("noneHint")} /> : (
        <ul className="divide-y divide-[var(--t-border)] border-y border-[var(--t-border)]">
          {listings.map((listing) => <Row key={listing.id} listing={listing} offers={offers} onEdit={() => setEditing(listing)} onChanged={onChanged} />)}
        </ul>
      )}
    </>
  );
}

function Row({ listing, offers, onEdit, onChanged }: { listing: Listing; offers?: OffersData; onEdit: () => void; onChanged: () => Promise<void> }) {
  const t = useTranslations("dash");
  const tc = useTranslations("card");
  const locale = useLocale();
  const adoption = listing.listing_type === "adoption";
  const title = listing.title[locale] || listing.title.en;
  const statusKey = listing.status === "sold" && adoption ? "adopted" : listing.status;
  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
      toast.success(message);
      await onChanged();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };
  const setStatus = (status: string, message = t("changed")) => run(() => api.listings.update(listing.id, { status }), message);

  return (
    <li className="py-4 flex flex-wrap items-center gap-4">
      <div className="w-16 h-16 rounded-xl overflow-hidden bg-[var(--t-elevated)] shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {listing.images[0] && <img src={listing.images[0].url} alt="" className="w-full h-full object-cover" />}
      </div>
      <div className="min-w-0 flex-1 basis-48">
        <p className="font-bold text-[var(--t-text)]">{title}</p>
        <p className="text-sm text-[var(--t-text-secondary)] tabular-nums">{adoption ? tc("forAdoption") : formatPrice(listing.price, locale)} · {listing.view_count} {t("views").toLowerCase()}</p>
        <span className="badge badge-neutral mt-1.5">{t(`status_${statusKey}`)}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {listing.status === "active" && <Link href={`/${locale}/listings/${listing.id}`} className={ACTION}>{t("view")}</Link>}
        <button type="button" onClick={onEdit} className={ACTION}>{t("edit")}</button>
        {listing.status === "active" && <button type="button" onClick={() => setStatus("draft")} className={ACTION}>{t("pause")}</button>}
        {listing.status === "active" && <button type="button" onClick={() => setStatus("sold")} className={ACTION}>{t(adoption ? "markAdopted" : "markSold")}</button>}
        {!["active", "pending_review"].includes(listing.status) && <button type="button" onClick={() => setStatus("pending_review", t("sentReview"))} className={ACTION}>{t("publish")}</button>}
        <ConfirmButton title={t("deleteTitle", { name: title })} text={t("deleteText")} confirmLabel={t("delete")} cancelLabel={t("cancel")} onConfirm={() => run(() => api.listings.delete(listing.id), t("deleted"))} className={`${ACTION} !text-[var(--t-accent-text)]`}>{t("delete")}</ConfirmButton>
      </div>
      {offers?.enabled && !adoption && listing.status === "active" && <PromoteListing id={listing.id} title={title} until={listing.featured_until} offers={offers} onBought={onChanged} />}
    </li>
  );
}
