"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Field } from "@/components/ui/field";
import { api } from "@/lib/api-client";

export function ConfirmEmail({ email }: { email: string }) {
  const t = useTranslations("recover");
  const locale = useLocale();
  const [sent, setSent] = useState(false);
  const send = async () => {
    try {
      await api.auth.sendVerification(locale);
      setSent(true);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--t-gold-text)] p-5">
      <p role="status" className="max-w-prose text-sm text-[var(--t-text)]">{t(sent ? "bannerSent" : "banner", { email })}</p>
      {!sent && <button type="button" onClick={send} className="btn-secondary">{t("bannerSend")}</button>}
    </div>
  );
}

export function AccountData() {
  const t = useTranslations("recover");
  const locale = useLocale();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const remove = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.account.remove(password);
      localStorage.removeItem("pt_token");
      localStorage.removeItem("pt_user");
      toast.success(t("deleted"));
      router.replace(`/${locale}`);
      router.refresh();
    } catch (error) {
      toast.error((error as Error).message);
      setBusy(false);
    }
  };

  return (
    <section className="mt-14 border-t border-[var(--t-border-hover)] pt-8">
      <h2 className="text-lg font-bold text-[var(--t-text)]">{t("dataTitle")}</h2>
      <p className="mt-2 mb-4 max-w-prose text-sm text-[var(--t-text-secondary)]">{t("dataText")}</p>
      <a href="/api/account/export" download className="btn-secondary inline-flex">{t("download")}</a>
      <details className="mt-6">
        <summary className="cursor-pointer min-h-11 inline-flex items-center text-sm font-semibold text-[var(--t-accent-text)]">{t("deleteTitle")}</summary>
        <form onSubmit={remove} className="mt-2 max-w-md space-y-4">
          <p className="text-sm text-[var(--t-text-secondary)]">{t("deleteText")}</p>
          <Field label={t("currentPassword")} required><input type="password" autoComplete="current-password" className="input-dark w-full" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <button type="submit" disabled={busy || !password} className="btn-primary disabled:opacity-60">{t("deleteSubmit")}</button>
        </form>
      </details>
    </section>
  );
}
