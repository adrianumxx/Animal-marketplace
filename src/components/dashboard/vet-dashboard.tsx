"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check } from "@/components/dashboard/listing-form";
import { ProfileForm } from "@/components/dashboard/profile-form";
import { DashboardShell } from "@/components/dashboard/shell";
import { LoadState } from "@/components/ui/load-state";
import { useLoad } from "@/hooks/use-load";
import { api, type VetProfileData } from "@/lib/api-client";
import { WEEKDAYS, weekdayName } from "@/lib/weekdays";

const LISTS = ["services", "specializations", "languages"] as const;
const FIELDS = ["clinic_name", "bio_en", "location_city", "phone", "website_url", "booking_url", ...LISTS];
const DEFAULT_HOURS = { open: "09:00", close: "18:00" };
type Hours = Record<number, { open: string; close: string } | undefined>;
const loadVet = async () => (await api.vetDash.me()).profile;
const splitList = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean);

export function VetDashboard() {
  const t = useTranslations("dash");
  const locale = useLocale();
  const { data, failed, reload } = useLoad(loadVet);
  if (!data) return <LoadState failed={failed} onRetry={reload} />;
  return (
    <DashboardShell title={data.clinic_name ?? ""} subtitle={t("vet")} status={data.verification_status} publicHref={`/${locale}/vets/${data.slug}`}
      tabs={[{ id: "profile", label: t("tabProfile"), content: <VetProfile profile={data} onSaved={reload} /> }]} />
  );
}

function VetProfile({ profile, onSaved }: { profile: VetProfileData; onSaved: () => Promise<void> }) {
  const t = useTranslations("dash");
  const locale = useLocale();
  const [hours, setHours] = useState<Hours>(() => Object.fromEntries((profile.opening_hours ?? []).map(({ weekday, open, close }) => [weekday, { open, close }])));
  const [flags, setFlags] = useState({ telemedicine: Boolean(profile.telemedicine), accepts_new_patients: profile.accepts_new_patients !== false });
  const details = profile as unknown as Record<string, unknown>;
  const initial = {
    ...Object.fromEntries([...FIELDS, "avatar_url"].map((key) => [key, String(details[key] ?? "")])),
    ...Object.fromEntries(LISTS.map((key) => [key, (profile[key] ?? []).join(", ")])),
    bio_en: profile.bio?.en ?? "",
  };

  const save = async (values: Record<string, string>) => {
    const lists = Object.fromEntries(LISTS.map((key) => [key, splitList(values[key])]));
    const opening_hours = WEEKDAYS.flatMap((weekday) => { const day = hours[weekday]; return day ? [{ weekday, ...day }] : []; });
    await api.vetDash.update({ ...values, ...lists, ...flags, opening_hours });
    await onSaved();
  };

  return (
    <ProfileForm fields={FIELDS} requiredField="clinic_name" photoField="avatar_url" initial={initial} onSave={save}>
      <div>{(["telemedicine", "accepts_new_patients"] as const).map((key) => <Check key={key} label={t(key)} checked={flags[key]} onChange={(on) => setFlags((all) => ({ ...all, [key]: on }))} />)}</div>
      <fieldset>
        <legend className="text-sm font-semibold text-[var(--t-text)] mb-1">{t("hours")}</legend>
        {WEEKDAYS.map((weekday) => {
          const day = hours[weekday];
          const label = weekdayName(weekday, locale);
          return (
            <div key={weekday} className="flex flex-wrap items-center gap-x-4 min-h-12">
              <div className="w-36"><Check label={label} checked={Boolean(day)} onChange={(on) => setHours((all) => ({ ...all, [weekday]: on ? DEFAULT_HOURS : undefined }))} /></div>
              {day && (["open", "close"] as const).map((edge) => <input key={edge} type="time" required aria-label={t(edge === "open" ? "opens" : "closes", { day: label })} value={day[edge]} onChange={(e) => setHours((all) => ({ ...all, [weekday]: { ...day, [edge]: e.target.value } }))} className="input-dark !w-32" />)}
            </div>
          );
        })}
      </fieldset>
    </ProfileForm>
  );
}
