"use client";

import { useTranslations } from "next-intl";

/** Skeleton while loading, and a way to retry when loading failed. */
export function LoadState({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  const t = useTranslations("problem");
  if (!failed) return <div className="max-w-6xl mx-auto px-4 py-10"><div aria-hidden className="skeleton h-96 rounded-2xl" /></div>;
  return (
    <div role="alert" className="max-w-md mx-auto px-6 py-24 text-center">
      <p className="text-xl font-bold text-[var(--t-text)]">{t("title")}</p>
      <p className="text-[var(--t-text-secondary)] mt-2 mb-6">{t("hint")}</p>
      <button type="button" onClick={onRetry} className="btn-primary">{t("retry")}</button>
    </div>
  );
}
