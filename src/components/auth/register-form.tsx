"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { AuthCard } from "@/components/auth/auth-card";
import { Field } from "@/components/ui/field";
import { api } from "@/lib/api-client";
import { homeForCapabilities, safeReturnPath } from "@/lib/return-to";

const ROLES = ["buyer", "seller", "shelter", "vet"] as const;
type Role = (typeof ROLES)[number];
const BUSINESS_LABEL = { seller: "kennelName", shelter: "shelterName", vet: "clinicName" } as const;
const MIN_PASSWORD_LENGTH = 8;

export function RegisterForm() {
  const t = useTranslations("login");
  const locale = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeReturnPath(params.get("next"), locale);
  const [role, setRole] = useState<Role>(ROLES.find((value) => value === params.get("role")) ?? "buyer");
  const [form, setForm] = useState({ full_name: "", email: "", password: "", business_name: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const bind = (key: keyof typeof form) => ({
    className: "input-dark w-full", value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((current) => ({ ...current, [key]: e.target.value })),
  });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { token, user, seller_id } = await api.auth.signup({ ...form, role, locale, business_name: role === "buyer" ? undefined : form.business_name });
      localStorage.setItem("pt_token", token);
      localStorage.setItem("pt_user", JSON.stringify({ ...user, seller_id }));
      router.push(next ?? (role === "buyer" ? `/${locale}/account` : homeForCapabilities(locale, [role])));
      router.refresh();
    } catch (cause) {
      setError((cause as Error).message);
      setBusy(false);
    }
  };

  return (
    <AuthCard title={t("register")} subtitle={t("registerSubtitle")} error={error}>
      <form onSubmit={submit} className="space-y-4">
        <fieldset>
          <legend className="text-sm font-semibold text-[var(--t-text)] mb-2">{t("iWant")}</legend>
          <div className="space-y-2">
            {ROLES.map((value) => (
              <label key={value} className="flex items-start gap-3 rounded-xl border border-[var(--t-border-hover)] p-3 cursor-pointer has-checked:border-[var(--color-accent)] has-checked:bg-[var(--t-fill)]">
                <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} className="mt-1 accent-[var(--color-accent)]" />
                <span><span className="block text-sm font-semibold text-[var(--t-text)]">{t(value)}</span><span className="block text-sm text-[var(--t-text-secondary)]">{t(`${value}Desc`)}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        {role !== "buyer" && <Field label={t(BUSINESS_LABEL[role])} required><input autoComplete="organization" minLength={2} {...bind("business_name")} /></Field>}
        <Field label={t("fullName")} required><input autoComplete="name" {...bind("full_name")} /></Field>
        <Field label={t("email")} required><input type="email" autoComplete="email" {...bind("email")} /></Field>
        <Field label={t("password")} hint={t("passwordHint")} required><input type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} {...bind("password")} /></Field>
        <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">{t(busy ? "creating" : "register")}</button>
      </form>
      <p className="text-sm text-[var(--t-text-secondary)] mt-4">
        {t("agree")} <Link href={`/${locale}/terms`} className="underline">{t("terms")}</Link> {t("and")} <Link href={`/${locale}/privacy`} className="underline">{t("privacy")}</Link>.
      </p>
      <p className="text-sm text-[var(--t-text-secondary)] mt-6">{t("haveAccount")} <Link href={`/${locale}/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-[var(--t-accent-text)] hover:underline">{t("title")}</Link></p>
    </AuthCard>
  );
}
