"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check } from "@/components/dashboard/listing-form";
import { SPECIES } from "@/components/marketplace/search-filters";
import { Field } from "@/components/ui/field";
import { api, type Preferences } from "@/lib/api-client";

const CENTS = 100;

export function PreferencesForm({ initial }: { initial: Preferences }) {
  const t = useTranslations("account");
  const tc = useTranslations("home.categories");
  const td = useTranslations("dash");
  const [prefs, setPrefs] = useState(initial);
  const [saving, setSaving] = useState(false);
  const toggle = (slug: string, on: boolean) => setPrefs((all) => ({ ...all, species: on ? [...all.species, slug] : all.species.filter((item) => item !== slug) }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      setPrefs((await api.memory.setPreferences(prefs)).preferences);
      toast.success(td("saved"));
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="max-w-md space-y-5">
      <p className="text-sm text-[var(--t-text-secondary)]">{t("prefsHint")}</p>
      <fieldset><legend className="text-sm font-semibold text-[var(--t-text)]">{t("speciesTitle")}</legend><div className="grid grid-cols-2">{SPECIES.map((slug) => <Check key={slug} label={tc(slug)} checked={prefs.species.includes(slug)} onChange={(on) => toggle(slug, on)} />)}</div></fieldset>
      <Field label={t("budgetTitle")}><input type="number" min={0} className="input-dark w-full" value={prefs.budget_max === null ? "" : prefs.budget_max / CENTS} onChange={(e) => setPrefs((all) => ({ ...all, budget_max: e.target.value ? Math.round(Number(e.target.value) * CENTS) : null }))} /></Field>
      <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">{t(saving ? "saving" : "save")}</button>
    </form>
  );
}
