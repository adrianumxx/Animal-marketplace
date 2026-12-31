import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

export default function NotFound() {
  const t = useTranslations("lost");
  const ta = useTranslations("animals");
  const locale = useLocale();
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-6 text-center">
      <div className="max-w-md">
        <h1 className="text-3xl font-bold text-[var(--t-text)]">{t("title")}</h1>
        <p className="text-[var(--t-text-secondary)] mt-3 mb-7">{t("hint")}</p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link href={`/${locale}/search`} className="btn-primary">{ta("browse")}</Link>
          <Link href={`/${locale}`} className="btn-secondary">{t("home")}</Link>
        </div>
      </div>
    </div>
  );
}
