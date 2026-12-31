"use client";

import { useId } from "react";
import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { GuaranteeTerms } from "@/components/deals/guarantee-offer";
import { Field } from "@/components/ui/field";
import { useListingForm, type ListingKind, type ListingValues } from "@/hooks/use-listing-form";
import { GUARANTEE_DAYS } from "@/lib/deal-rules";
import type { Listing, NamedOption } from "@/lib/api-client";

const HEALTH = ["vaccinated", "dewormed", "vet_checked", "pedigree"] as const;
const COUNTRIES = ["BE", "NL", "LU"] as const;
const INPUT = "input-dark w-full";
type TextKey = { [K in keyof ListingValues]: ListingValues[K] extends string ? K : never }[keyof ListingValues];

export function ListingForm({ kind, listing, onSaved, onCancel }: { kind: ListingKind; listing?: Listing; onSaved: () => void; onCancel: () => void }) {
  const t = useTranslations("dash");
  const tc = useTranslations("card");
  const tg = useTranslations("guarantee");
  const locale = useLocale();
  const form = useListingForm(kind, listing, onSaved);
  const { values, set } = form;
  const bind = (key: TextKey) => ({
    className: INPUT, value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => set(key, e.target.value),
  });
  const name = (option: NamedOption) => option[`name_${locale}` as "name_en"] || option.name_en;
  const submit = (event: React.FormEvent) => { event.preventDefault(); void form.save(listing ? undefined : "pending_review"); };

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-5">
      <h2 className="text-xl font-bold text-[var(--t-text)]">{t(listing ? "editListing" : "newListing")}</h2>
      {form.error && <p role="alert" className="rounded-xl border border-[var(--color-accent)] px-4 py-3 text-sm text-[var(--t-text)]">{form.error}</p>}
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label={t("species")} required>
          <select {...bind("species_id")} disabled={Boolean(listing)} onChange={(e) => { set("species_id", e.target.value); set("breed_id", ""); }}>
            <option value="">{t("choose")}</option>{form.species.map((s) => <option key={s.id} value={s.id}>{name(s)}</option>)}
          </select>
        </Field>
        <Field label={t("breed")}><select {...bind("breed_id")}><option value="">{t("unknown")}</option>{form.breeds.map((b) => <option key={b.id} value={b.id}>{name(b)}</option>)}</select></Field>
        <Field label={t("gender")}><select {...bind("gender")}><option value="">{t("unknown")}</option><option value="male">{tc("male")}</option><option value="female">{tc("female")}</option></select></Field>
        <Field label={t("ageWeeks")}><input type="number" min={0} max={2600} {...bind("age_weeks")} /></Field>
      </div>
      <Field label={t("title")} required><input minLength={2} maxLength={180} {...bind("title")} /></Field>
      <Field label={t("description")} hint={t("descriptionHint")}><textarea rows={5} maxLength={8000} {...bind("description")} className={`${INPUT} !h-auto py-3`} /></Field>
      {kind === "sale" && (
        <div className="grid sm:grid-cols-2 gap-4 items-end">
          <Field label={t("price")} required><input type="number" min={1} max={1000000} step="0.01" inputMode="decimal" {...bind("price")} /></Field>
          <Check label={t("negotiable")} checked={values.price_negotiable} onChange={(on) => set("price_negotiable", on)} />
        </div>
      )}
      <Photos images={form.images} uploading={form.busy === "photos"} onAdd={form.addPhotos} onRemove={(url) => form.setImages((all) => all.filter((item) => item !== url))} />
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label={t("city")} required><input maxLength={120} {...bind("location_city")} /></Field>
        <Field label={t("country")} required><select {...bind("location_country")}>{COUNTRIES.map((code) => <option key={code} value={code}>{t(code)}</option>)}</select></Field>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold text-[var(--t-text)] mb-1">{t("health")}</legend>
        <div className="grid sm:grid-cols-2">{HEALTH.map((key) => <Check key={key} label={t(key)} checked={values[key]} onChange={(on) => set(key, on)} />)}</div>
      </fieldset>
      {form.canGuarantee && (
        <fieldset className="rounded-2xl border border-[var(--t-teal-text)] p-5">
          <legend className="px-2 text-sm font-bold text-[var(--t-text)]">{tg("name", { days: GUARANTEE_DAYS })}</legend>
          <p className="text-sm text-[var(--t-text)]">{tg("why")}</p>
          <Check label={tg("choose")} checked={values.health_guarantee} onChange={(on) => set("health_guarantee", on)} />
          <GuaranteeTerms />
          <p className="mt-2 text-sm text-[var(--t-text-secondary)]">{tg("change")}</p>
        </fieldset>
      )}
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label={t("microchip")} hint={t("microchipHint")}><input maxLength={80} {...bind("microchip_number")} /></Field>
        <Field label={t("readyDate")}><input type="date" {...bind("ready_date")} /></Field>
      </div>
      {kind === "sale" && <Field label={t("documents")} hint={t("documentsHint")}><input type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => form.setDocuments(Array.from(e.target.files ?? []))} className="block w-full text-sm text-[var(--t-text-secondary)]" /></Field>}
      {listing?.status === "active" && <p className="text-sm text-[var(--t-text-secondary)]">{t("reviewAgain")}</p>}
      <div className="flex flex-wrap gap-3 pt-2">
        <button type="submit" disabled={form.busy !== ""} className="btn-primary disabled:opacity-60">{t(form.busy === "saving" ? "saving" : listing ? "save" : "saveReview")}</button>
        {!listing && <button type="button" disabled={form.busy !== ""} onClick={(e) => { if (e.currentTarget.form?.reportValidity()) void form.save("draft"); }} className="btn-secondary disabled:opacity-60">{t("saveDraft")}</button>}
        <button type="button" onClick={onCancel} className="min-h-11 px-4 text-sm font-semibold text-[var(--t-text-secondary)]">{t("cancel")}</button>
      </div>
    </form>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return <label className="flex items-center gap-3 min-h-11 text-sm text-[var(--t-text)] cursor-pointer"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="w-5 h-5 accent-[var(--color-accent)]" /> {label}</label>;
}

function Photos({ images, uploading, onAdd, onRemove }: { images: string[]; uploading: boolean; onAdd: (files: FileList | null) => void; onRemove: (url: string) => void }) {
  const t = useTranslations("dash");
  const id = useId();
  return (
    <div>
      <p className="text-sm font-semibold text-[var(--t-text)] mb-2">{t("photos")}</p>
      <ul className="flex flex-wrap gap-3 mb-3 empty:hidden">
        {images.map((url, index) => (
          <li key={url} className="relative w-24 h-24 rounded-xl overflow-hidden bg-[var(--t-elevated)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="w-full h-full object-cover" />
            {index === 0 && <span className="badge badge-on-photo absolute bottom-1 left-1">{t("cover")}</span>}
            <button type="button" onClick={() => onRemove(url)} aria-label={t("removePhoto", { n: index + 1 })} className="absolute top-1 right-1 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center"><X size={14} /></button>
          </li>
        ))}
      </ul>
      <input id={id} type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={(e) => onAdd(e.target.files)} className="peer sr-only" />
      <label htmlFor={id} className="btn-secondary inline-flex cursor-pointer text-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--color-accent)]">{t(uploading ? "uploading" : "addPhotos")}</label>
    </div>
  );
}
