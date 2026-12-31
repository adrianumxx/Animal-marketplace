"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ConfirmButton } from "@/components/ui/confirm-button";
import type { ConversationHead } from "@/lib/api-client";

/** In a chat with a clinic: the clinic confirms the visit, which opens the reviews for both. */
export function VisitStatus({ head, onConfirm }: { head: ConversationHead; onConfirm: () => Promise<void> }) {
  const t = useTranslations("reviews");
  const locale = useLocale();
  if (head.visit === "confirmed") return <Link href={`/${locale}/reviews`} className="btn-secondary text-sm ml-auto shrink-0">{t("afterVisit")}</Link>;
  if (head.visit !== "confirmable") return null;
  return (
    <ConfirmButton title={t("confirmVisit")} text={t("confirmVisitText", { name: head.counterpart })} confirmLabel={t("confirmVisit")} cancelLabel={t("back")}
      onConfirm={onConfirm} className="btn-secondary text-sm ml-auto shrink-0">{t("confirmVisit")}</ConfirmButton>
  );
}
