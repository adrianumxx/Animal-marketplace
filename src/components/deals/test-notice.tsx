import { FlaskConical } from "lucide-react";

export function TestNotice({ text }: { text: string }) {
  return (
    <p className="flex gap-3 rounded-xl border border-dashed border-[var(--t-gold-text)] p-3 text-sm font-semibold text-[var(--t-text)]">
      <FlaskConical size={18} aria-hidden className="shrink-0 text-[var(--t-gold-text)]" /> {text}
    </p>
  );
}
