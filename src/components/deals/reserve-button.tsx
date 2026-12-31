"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { api } from "@/lib/api-client";

export function ReserveButton({ listingId, label }: { listingId: string; label: string }) {
  const t = useTranslations("deal");
  const locale = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const reserve = async () => {
    setBusy(true);
    try {
      await api.deals.create(listingId);
      toast.success(t("requestSent"));
      router.push(`/${locale}/deals`);
    } catch (error) {
      toast.error((error as Error).message);
      setBusy(false);
    }
  };
  return <button type="button" onClick={reserve} disabled={busy} className="btn-primary w-full disabled:opacity-60">{label}</button>;
}
