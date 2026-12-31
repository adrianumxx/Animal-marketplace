"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { AuthCard } from "@/components/auth/auth-card";
import { Field } from "@/components/ui/field";
import { api } from "@/lib/api-client";
import { tokenFromLink } from "@/lib/return-to";

const MIN_PASSWORD = 8;

export function ResetForm() {
  const t = useTranslations("recover");
  const locale = useLocale();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setState("busy");
    try {
      await api.auth.reset(tokenFromLink(), password);
      setState("done");
    } catch (cause) {
      setError((cause as Error).message);
      setState("idle");
    }
  };

  if (state === "done") return (
    <AuthCard title={t("resetDone")} subtitle={t("resetDoneText")} error="">
      <Link href={`/${locale}/login`} className="btn-primary inline-flex">{t("goLogin")}</Link>
    </AuthCard>
  );
  return (
    <AuthCard title={t("resetTitle")} subtitle={t("resetText")} error={error}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("newPassword")} hint={t("passwordHint")} required><input type="password" autoComplete="new-password" minLength={MIN_PASSWORD} className="input-dark w-full" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <button type="submit" disabled={state === "busy"} className="btn-primary w-full disabled:opacity-60">{t("resetSubmit")}</button>
      </form>
      {error && <p className="text-sm mt-6"><Link href={`/${locale}/forgot-password`} className="font-semibold text-[var(--t-accent-text)] hover:underline">{t("newLink")}</Link></p>}
    </AuthCard>
  );
}
