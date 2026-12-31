"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { api, type AppUser } from "@/lib/api-client";

export function StartSelling() {
  const t = useTranslations("join");
  const locale = useLocale();
  const router = useRouter();
  const [user, setUser] = useState<AppUser | null>(null);
  const [busy, setBusy] = useState(false);
  const isSeller = Boolean(user?.capabilities?.includes("seller"));

  // Signed-out visitors simply keep the "create an account" button.
  useEffect(() => { api.auth.me().then(setUser).catch(() => undefined); }, []);

  const start = async () => {
    if (!user) return router.push(`/${locale}/register?role=seller`);
    if (isSeller) return router.push(`/${locale}/dashboard`);
    setBusy(true);
    try {
      await api.account.become({ capability: "seller", breeder: true });
      router.push(`/${locale}/dashboard`);
    } catch (error) {
      toast.error((error as Error).message);
      setBusy(false);
    }
  };

  return <button type="button" onClick={start} disabled={busy} className="btn-primary disabled:opacity-60">{t(busy ? "busy" : !user ? "create" : isSeller ? "open" : "start")}</button>;
}
