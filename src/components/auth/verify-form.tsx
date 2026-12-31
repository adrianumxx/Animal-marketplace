"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { AuthCard } from "@/components/auth/auth-card";
import { api } from "@/lib/api-client";
import { tokenFromLink } from "@/lib/return-to";

/** Needs a click, because email scanners open links on their own and would use up the token. */
export function VerifyForm() {
  const t = useTranslations("recover");
  const locale = useLocale();
  const [error, setError] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");

  const confirm = async () => {
    setError("");
    setState("busy");
    try {
      await api.auth.verify(tokenFromLink());
      setState("done");
    } catch (cause) {
      setError((cause as Error).message);
      setState("idle");
    }
  };

  return (
    <AuthCard title={t(state === "done" ? "verifyDone" : "verifyTitle")} subtitle={t(state === "done" ? "verifyDoneText" : "verifyText")} error={error}>
      {state === "done"
        ? <Link href={`/${locale}/account`} className="btn-primary inline-flex">{t("goAccount")}</Link>
        : <button type="button" onClick={confirm} disabled={state === "busy"} className="btn-primary disabled:opacity-60">{t("verifySubmit")}</button>}
    </AuthCard>
  );
}
