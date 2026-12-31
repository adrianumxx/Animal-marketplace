"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

const LANGUAGES = [["en", "English"], ["fr", "Français"], ["nl", "Nederlands"]] as const;

export function LanguageSwitcher({ currentLocale }: { currentLocale: string }) {
  const t = useTranslations("menu");
  const pathname = usePathname();
  const router = useRouter();

  const change = (code: string) => {
    const rest = pathname.split("/").slice(2).join("/");
    router.push(`/${code}${rest ? `/${rest}` : ""}${window.location.search}`);
  };

  return (
    <select aria-label={t("language")} value={currentLocale} onChange={(e) => change(e.target.value)}
      className="h-10 px-2 rounded-full bg-transparent text-sm font-semibold text-[var(--t-text)] hover:bg-[var(--t-fill-strong)] cursor-pointer">
      {LANGUAGES.map(([code, label]) => <option key={code} value={code} className="bg-[var(--t-surface)] text-[var(--t-text)]">{label}</option>)}
    </select>
  );
}
