"use client";

import { useState } from "react";
import { Photo } from "@/components/ui/photo";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";

const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=2200&q=80&auto=format`;
const SCENES = [
  { slug: "dogs", src: photo("1583511655857-d19b40a7a54e"), position: "object-center" },
  { slug: "cats", src: photo("1574158622682-e40e69881006"), position: "object-[60%_35%]" },
  { slug: "rabbits", src: photo("1585110396000-c9ffd4e4b308"), position: "object-center" },
  { slug: "birds", src: photo("1552728089-57bdde30beb3"), position: "object-top" },
  { slug: "horses", src: photo("1553284965-83fd3e82fa5a"), position: "object-center" },
] as const;
type Slug = (typeof SCENES)[number]["slug"];
const SELECT = "hero-select";

/** The search is a sentence to complete. Changing the animal changes the whole scene. */
export function Hero({ locale, cities }: { locale: string; cities: string[] }) {
  const t = useTranslations("home.say");
  const router = useRouter();
  const [type, setType] = useState("adoption");
  const [species, setSpecies] = useState<Slug>("dogs");
  const [city, setCity] = useState("");
  // Only the scenes already asked for are downloaded.
  const [seen, setSeen] = useState<readonly Slug[]>(["dogs"]);

  const choose = (slug: Slug) => {
    setSpecies(slug);
    setSeen((all) => (all.includes(slug) ? all : [...all, slug]));
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    router.push(`/${locale}/search?${new URLSearchParams({ type, species, ...(city ? { location: city } : {}) })}`);
  };

  return (
    <section data-scene={species} className="hero-scene relative isolate flex overflow-hidden">
      <div className="hero-stage">
        {SCENES.filter(({ slug }) => seen.includes(slug)).map(({ slug, src, position }) => (
          <Photo key={slug} src={src} alt="" fill preload={slug === "dogs"} sizes="(min-width: 1024px) 58vw, 100vw" className={`hero-photo object-cover ${position}`} data-on={slug === species} />
        ))}
      </div>
      <form role="search" onSubmit={submit} className="relative z-10 mt-auto w-full max-w-[1760px] mx-auto px-4 sm:px-10 lg:px-20 pb-10 lg:pb-16 pt-40">
        <h1 className="hero-say">
          {t.rich("sentence", {
            type: () => (
              <select aria-label={t("typeLabel")} value={type} onChange={(event) => setType(event.target.value)} className={SELECT}>
                <option value="adoption">{t("adopt")}</option>
                <option value="sale">{t("buy")}</option>
              </select>
            ),
            species: () => (
              <select aria-label={t("speciesLabel")} value={species} onChange={(event) => choose(event.target.value as Slug)} className={SELECT}>
                {SCENES.map(({ slug }) => <option key={slug} value={slug}>{t(slug)}</option>)}
              </select>
            ),
            city: () => (
              <select aria-label={t("cityLabel")} value={city} onChange={(event) => setCity(event.target.value)} className={SELECT}>
                <option value="">{t("anywhere")}</option>
                {cities.map((name) => <option key={name} value={name}>{t("near", { city: name })}</option>)}
              </select>
            ),
          })}
        </h1>
        <button type="submit" className="hero-go">{t("go")} <ArrowRight size={20} aria-hidden /></button>
      </form>
    </section>
  );
}
