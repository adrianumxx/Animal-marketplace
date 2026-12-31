import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export function VerifiedBadge({ size = "md", label, className }: { size?: "sm" | "md"; label: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold bg-[var(--t-fill-strong)] text-[var(--t-teal-text)]", className)}>
      <ShieldCheck size={size === "sm" ? 12 : 14} aria-hidden className="shrink-0" />
      {label}
    </span>
  );
}
