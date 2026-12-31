import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import type { DealStatus } from "@/lib/deal-rules";

const STEPS = ["step_request", "step_accepted", "step_paid", "step_home"] as const;
/** How many steps are done. Closed deals have no path left to show. */
const DONE: Partial<Record<DealStatus, number>> = { requested: 1, accepted: 2, held: 3, guarantee: 4, disputed: 3, completed: 4 };

export function DealSteps({ status, atHome }: { status: DealStatus; atHome: boolean }) {
  const t = useTranslations("deal");
  const done = atHome && status === "disputed" ? STEPS.length : DONE[status];
  if (done === undefined) return null;
  return (
    <ol className="grid grid-cols-4 gap-2">
      {STEPS.map((step, index) => {
        const complete = index < done;
        return (
          <li key={step} aria-current={index === done ? "step" : undefined} className={`border-t-4 pt-2 text-xs sm:text-sm ${complete ? "border-[var(--t-teal-text)] text-[var(--t-text)]" : "border-[var(--t-border-hover)] text-[var(--t-text-muted)]"} ${index === done ? "font-bold !text-[var(--t-text)]" : ""}`}>
            {complete && <Check size={14} aria-hidden className="inline mr-1 text-[var(--t-teal-text)]" />}{t(step)}{complete && <span className="sr-only"> ({t("stepDone")})</span>}
          </li>
        );
      })}
    </ol>
  );
}
