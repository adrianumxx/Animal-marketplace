export function AuthCard({ title, subtitle, error, children }: { title: string; subtitle: string; error: string; children: React.ReactNode }) {
  return (
    <div className="max-w-md mx-auto px-4 py-10 sm:py-16">
      <h1 className="text-3xl font-bold text-[var(--t-text)] tracking-[-0.02em]">{title}</h1>
      <p className="text-[var(--t-text-secondary)] mt-2 mb-7">{subtitle}</p>
      {error && <p role="alert" className="rounded-xl border border-[var(--color-accent)] px-4 py-3 mb-5 text-sm text-[var(--t-text)]">{error}</p>}
      {children}
    </div>
  );
}
