"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { AuthCard } from "@/components/auth/auth-card";
import { Field } from "@/components/ui/field";
import { api } from "@/lib/api-client";
import { homeForCapabilities, safeReturnPath } from "@/lib/return-to";

export function LoginForm() {
  const t = useTranslations("login");
  const locale = useLocale();
  const router = useRouter();
  const next = safeReturnPath(useSearchParams().get("next"), locale);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { token, user, seller_id } = await api.auth.login({ email, password });
      localStorage.setItem("pt_token", token);
      localStorage.setItem("pt_user", JSON.stringify({ ...user, seller_id }));
      router.push(next ?? homeForCapabilities(locale, user.capabilities));
      router.refresh();
    } catch (cause) {
      setError((cause as Error).message);
      setBusy(false);
    }
  };

  return (
    <AuthCard title={t("title")} subtitle={t("subtitle")} error={error}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("email")} required><input type="email" autoComplete="email" className="input-dark w-full" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label={t("password")} required><input type="password" autoComplete="current-password" className="input-dark w-full" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">{t(busy ? "busy" : "submit")}</button>
      </form>
      <p className="text-sm mt-4"><Link href={`/${locale}/forgot-password`} className="font-semibold text-[var(--t-text-secondary)] hover:underline">{t("forgot")}</Link></p>
      <p className="text-sm text-[var(--t-text-secondary)] mt-6">{t("noAccount")} <Link href={`/${locale}/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-[var(--t-accent-text)] hover:underline">{t("create")}</Link></p>
    </AuthCard>
  );
}
