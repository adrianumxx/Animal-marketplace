import Link from "next/link";

export function Logo({ locale }: { locale: string }) {
  return (
    <Link href={`/${locale}`} aria-label="PawTrust" className="shrink-0 inline-flex items-center gap-2 min-h-10">
      <span aria-hidden className="w-8 h-8 rounded-xl bg-[var(--color-accent)] flex items-center justify-center">
        <svg width="18" height="18" viewBox="0 0 32 32" fill="none"><path d="M10 13c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm12 0c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-6 2c-3.3 0-6 2.7-6 6 0 1.7 1.3 3 3 3h6c1.7 0 3-1.3 3-3 0-3.3-2.7-6-6-6z" fill="white" /></svg>
      </span>
      <span aria-hidden className="font-bold text-lg tracking-[-0.02em] text-[var(--t-text)] font-[family-name:var(--font-display)]">paw<span className="text-[var(--t-accent-text)]">trust</span></span>
    </Link>
  );
}
