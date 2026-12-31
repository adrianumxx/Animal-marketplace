import Link from "next/link";
import { PawPrint } from "lucide-react";

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: { href: string; label: string } }) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--t-border-hover)] text-center px-6 py-16">
      <PawPrint size={28} aria-hidden className="mx-auto mb-4 text-[var(--t-text-muted)]" />
      <p className="font-bold text-[var(--t-text)]">{title}</p>
      {hint && <p className="text-sm text-[var(--t-text-secondary)] mt-2 max-w-md mx-auto">{hint}</p>}
      {action && <Link href={action.href} className="btn-primary inline-flex mt-6">{action.label}</Link>}
    </div>
  );
}
