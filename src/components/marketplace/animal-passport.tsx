import { Photo } from "@/components/ui/photo";
import { getTranslations } from "next-intl/server";
import { PawPrint } from "lucide-react";
import type { PublicListing } from "@/lib/public-data";

interface Props { listing: PublicListing; title: string; locale: string; facts: { label: string; value: string }[] }

/** Everything the owner declared, laid out like a pet passport. The stamp is about the profile, never the animal. */
export async function AnimalPassport({ listing, title, locale, facts }: Props) {
  const t = await getTranslations({ locale, namespace: "listing" });
  const checks = [
    { label: t("microchipped"), ok: listing.microchipped }, { label: t("vaccinated"), ok: listing.vaccinated },
    { label: t("dewormed"), ok: listing.dewormed }, { label: t("vetChecked"), ok: listing.vet_checked },
    { label: t("pedigree"), ok: listing.pedigree },
  ];
  const checked = listing.seller.verification_status === "verified";
  return (
    <section aria-labelledby="passport-title" className="passport grid md:grid-cols-2">
      <div className="passport-page">
        <h2 id="passport-title" className="passport-title">{t("passportTitle")}</h2>
        <div className="mt-5 flex gap-5">
          <div className="relative w-28 sm:w-36 aspect-[4/5] shrink-0 overflow-hidden rounded bg-[var(--t-elevated)]">
            {listing.images[0] ? <Photo src={listing.images[0].url} alt="" fill sizes="144px" className="object-cover" /> : <PawPrint size={32} aria-hidden className="absolute inset-0 m-auto" />}
          </div>
          <dl className="min-w-0 space-y-2.5">
            <div><dt>{t("passportName")}</dt><dd>{title}</dd></div>
            {facts.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd className="capitalize">{value}</dd></div>)}
          </dl>
        </div>
      </div>
      <div className="passport-page passport-right">
        <h3 className="passport-title">{t("health")}</h3>
        <ul className="mt-4">
          {checks.map(({ label, ok }) => <li key={label} className="passport-row"><span>{label}</span><strong className={ok ? "" : "font-normal"}>{t(ok ? "declared" : "notProvided")}</strong></li>)}
        </ul>
        <p className="mt-4 text-sm">{t("passportNote")}</p>
        {checked && <p className="passport-stamp">{t("passportStamp")}</p>}
      </div>
    </section>
  );
}
