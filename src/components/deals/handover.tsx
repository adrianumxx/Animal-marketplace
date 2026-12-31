"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Field } from "@/components/ui/field";
import { CODE_LENGTH } from "@/lib/deal-rules";

const CHECKS = ["check_seen", "check_chip", "check_papers", "check_healthy"] as const;

/** The code releases the money, so it appears only after the buyer went through the checks. */
export function BuyerHandover({ code, guarantee }: { code: string; guarantee: boolean }) {
  const t = useTranslations("deal");
  const tg = useTranslations("guarantee");
  const [checked, setChecked] = useState<readonly string[]>([]);
  const ready = checked.length === CHECKS.length;
  const toggle = (key: string) => setChecked((all) => (all.includes(key) ? all.filter((item) => item !== key) : [...all, key]));
  return (
    <div className="rounded-2xl border border-[var(--t-border-hover)] bg-[var(--t-surface)] p-5">
      <fieldset>
        <legend className="font-bold text-[var(--t-text)]">{t("checksTitle")}</legend>
        <div className="mt-2">
          {CHECKS.map((key) => (
            <label key={key} className="flex items-center gap-3 min-h-11 text-sm text-[var(--t-text)] cursor-pointer">
              <input type="checkbox" checked={checked.includes(key)} onChange={() => toggle(key)} className="size-5 shrink-0 accent-[var(--color-accent)]" /> {t(key)}
            </label>
          ))}
        </div>
      </fieldset>
      <div aria-live="polite" className="mt-3 border-t border-[var(--t-border)] pt-4">
        {ready ? (
          <>
            <p className="text-sm text-[var(--t-text-secondary)]">{guarantee ? tg("codeGive") : t("codeGive")}</p>
            <p aria-label={code.split("").join(" ")} className="mt-2 text-4xl font-bold tabular-nums tracking-[0.2em] text-[var(--t-text)]">{code}</p>
          </>
        ) : <p className="text-sm text-[var(--t-text-secondary)]">{t("codeLocked")}</p>}
      </div>
    </div>
  );
}

export function OwnerHandover({ onSubmit }: { onSubmit: (code: string) => Promise<void> }) {
  const t = useTranslations("deal");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    await onSubmit(code);
    setCode("");
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="rounded-2xl border border-[var(--t-border-hover)] bg-[var(--t-surface)] p-5 space-y-4">
      <Field label={t("codeLabel")} hint={t("codeHint")}>
        <input inputMode="numeric" autoComplete="off" maxLength={CODE_LENGTH} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} className="input-dark w-full max-w-56 text-2xl font-bold tabular-nums tracking-[0.2em]" />
      </Field>
      <button type="submit" disabled={busy || code.length !== CODE_LENGTH} className="btn-primary disabled:opacity-60">{t("codeSubmit")}</button>
    </form>
  );
}
