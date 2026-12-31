"use client";

import { useTranslations } from "next-intl";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("problem");
  return (
    <div role="alert" className="min-h-[70vh] flex items-center justify-center px-6 text-center">
      <div className="max-w-md">
        <h1 className="text-3xl font-bold text-[var(--t-text)]">{t("title")}</h1>
        <p className="text-[var(--t-text-secondary)] mt-3 mb-7">{t("hint")}</p>
        <button type="button" onClick={reset} className="btn-primary">{t("retry")}</button>
      </div>
    </div>
  );
}
