import { cache } from "react";
import type { Metadata } from "next";
import { Photo } from "@/components/ui/photo";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CalendarCheck, Globe, MapPin, Phone, Star, UserCheck, Video } from "lucide-react";
import { MessageButton } from "@/components/ui/message-button";
import { VetReview } from "@/components/reviews/vet-review";
import { ReviewList, type PublicReview } from "@/components/ui/review-list";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { getVetBySlug } from "@/lib/public-data";
import { WEEKDAYS, weekdayName } from "@/lib/weekdays";

type Props = { params: Promise<{ locale: string; slug: string }> };
type Vet = {
  id: string; business_name: string; bio?: Record<string, string>; location_city?: string; location_country?: string; license_number?: string;
  specializations?: string[]; services?: string[]; languages?: string[]; telemedicine?: boolean; accepts_new_patients?: boolean;
  phone?: string; website_url?: string; booking_url?: string; avatar_url?: string; rating?: number; review_count?: number;
  opening_hours?: { weekday: number; open: string; close: string }[];
};
const loadVet = cache(getVetBySlug);
const CARD = "bg-[var(--t-surface)] rounded-2xl border border-[var(--t-border)] p-6";
const LINK = "btn-secondary inline-flex items-center justify-center gap-2";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await loadVet((await params).slug);
  return data ? { title: (data.vet as unknown as Vet).business_name } : {};
}

export default async function VetProfilePage({ params }: Props) {
  const { locale, slug } = await params;
  const data = await loadVet(slug);
  if (!data) notFound();
  const [t, td, tc] = await Promise.all(["vet", "directory", "card"].map((namespace) => getTranslations({ locale, namespace })));
  const vet = data.vet as unknown as Vet;
  const bio = vet.bio?.[locale] || vet.bio?.en;
  const hours = new Map((vet.opening_hours ?? []).map((day) => [day.weekday, day]));
  const tagGroups = [["specializations", vet.specializations], ["languages", vet.languages]] as const;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <header className={`${CARD} flex flex-col sm:flex-row gap-5`}>
        {vet.avatar_url ? <Photo src={vet.avatar_url} alt="" width={80} height={80} className="w-20 h-20 rounded-2xl object-cover shrink-0" />
          : <div aria-hidden className="w-20 h-20 rounded-2xl shrink-0 bg-[var(--color-accent-strong)] text-white text-3xl font-bold flex items-center justify-center">{vet.business_name.charAt(0)}</div>}
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold text-[var(--t-text)]">{vet.business_name}</h1>
          <VerifiedBadge label={tc("verified")} className="mt-2" />
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 mt-3 text-sm text-[var(--t-text-secondary)]">
            <span className="flex items-center gap-1.5"><MapPin size={14} aria-hidden />{[vet.location_city, vet.location_country].filter(Boolean).join(", ")}</span>
            <span className="flex items-center gap-1.5"><Star size={14} aria-hidden />{vet.review_count ? `${Number(vet.rating).toFixed(1)} · ${td("reviews", { count: vet.review_count })}` : t("noReviews")}</span>
            {vet.license_number && <span>{t("license")}: {vet.license_number}</span>}
            {vet.telemedicine && <span className="flex items-center gap-1.5"><Video size={14} aria-hidden />{t("telemedicine")}</span>}
            <span className="flex items-center gap-1.5"><UserCheck size={14} aria-hidden />{t(vet.accepts_new_patients ? "acceptingPatients" : "notAccepting")}</span>
          </div>
        </div>
        <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
          {vet.booking_url && <a href={vet.booking_url} target="_blank" rel="noopener noreferrer" className="btn-primary inline-flex items-center justify-center gap-2"><CalendarCheck size={15} aria-hidden /> {t("book")}</a>}
          <MessageButton target={{ vet_id: vet.id }} recipientName={vet.business_name} label={t("message")} />
          {vet.phone && <a href={`tel:${vet.phone}`} className={LINK}><Phone size={15} aria-hidden /> {t("call")}</a>}
          {vet.website_url && <a href={vet.website_url} target="_blank" rel="noopener noreferrer" className={LINK}><Globe size={15} aria-hidden /> {t("website")}</a>}
        </div>
      </header>
      {bio && <section className={CARD}><h2 className="text-lg font-bold text-[var(--t-text)] mb-3">{t("about")}</h2><p className="text-[var(--t-text-secondary)] leading-relaxed whitespace-pre-line max-w-prose">{bio}</p></section>}
      {hours.size > 0 && (
        <section className={CARD}>
          <h2 className="text-lg font-bold text-[var(--t-text)] mb-3">{t("hours")}</h2>
          <dl className="divide-y divide-[var(--t-border)] max-w-md">
            {WEEKDAYS.map((weekday) => { const day = hours.get(weekday); return <div key={weekday} className="flex justify-between py-2 text-sm text-[var(--t-text)]"><dt>{weekdayName(weekday, locale)}</dt><dd className="tabular-nums">{day ? `${day.open} – ${day.close}` : t("closed")}</dd></div>; })}
          </dl>
        </section>
      )}
      {tagGroups.map(([key, values]) => values && values.length > 0 && <section key={key} className={CARD}><h2 className="text-lg font-bold text-[var(--t-text)] mb-3">{t(key)}</h2><ul className="flex flex-wrap gap-2">{values.map((value) => <li key={value} className="badge badge-neutral capitalize">{value}</li>)}</ul></section>)}
      <ReviewList reviews={data.reviews as PublicReview[]} title={t("reviews")}><VetReview vetId={vet.id} /></ReviewList>
    </div>
  );
}
