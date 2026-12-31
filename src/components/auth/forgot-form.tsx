"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { AuthCard } from "@/components/auth/auth-card";
import { Field } from "@/components/ui/field";
import { api } from "@/lib/api-client";

export function ForgotForm() {
  const t = useTranslations("recover");
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setState("busy");
    try {
      await api.auth.forgot(email, locale);
      setState("sent");
    } catch (cause) {
      setError((cause as Error).message);
      setState("idle");
    }
  };

  return (
    <AuthCard title={t("forgotTitle")} subtitle={t("forgotText")} error={error}>
      {state === "sent" ? <p role="status" className="text-[var(--t-text)]">{t("forgotSent", { email })}</p> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label={t("email")} required><input type="email" autoComplete="email" className="input-dark w-full" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <button type="submit" disabled={state === "busy"} className="btn-primary w-full disabled:opacity-60">{t("forgotSubmit")}</button>
        </form>
      )}
      <p className="text-sm mt-6"><Link href={`/${locale}/login`} className="font-semibold text-[var(--t-accent-text)] hover:underline">{t("backToLogin")}</Link></p>
    </AuthCard>
  );
}
