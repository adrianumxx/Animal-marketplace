"use client";

import { Photo } from "@/components/ui/photo";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { PawPrint } from "lucide-react";
import { NoteForm } from "@/components/deals/deal-forms";
import { DealSteps } from "@/components/deals/deal-steps";
import { BuyerHandover, OwnerHandover } from "@/components/deals/handover";
import { RemedyForm } from "@/components/deals/remedy-form";
import { ReviewForm, type ReviewInput } from "@/components/reviews/review-form";
import { ClientRating } from "@/components/reviews/client-rating";
import { ConfirmButton } from "@/components/ui/confirm-button";
import type { DealEntry } from "@/lib/api-client";
import { GUARANTEE_DAYS, type DealAction, type Remedy } from "@/lib/deal-rules";
import { formatPrice } from "@/lib/utils";

const PRIMARY: DealAction[] = ["accept", "pay"];
/** These need a text or a code, so they have their own form. */
const WITH_FORM: DealAction[] = ["report", "reply", "handover"];
const THUMB = 80;

interface Props {
  deal: DealEntry;
  onAct: (action: DealAction, note?: string, remedy?: Remedy) => Promise<void>;
  onReview: (review: ReviewInput) => Promise<void>;
}

export function DealItem({ deal, onAct, onReview }: Props) {
  const t = useTranslations("deal");
  const tr = useTranslations("reviews");
  const tg = useTranslations("guarantee");
  const locale = useLocale();
  const money = (cents: number) => formatPrice(cents, locale);
  const adoption = deal.kind === "adoption";
  const owner = deal.viewer === "owner";
  const atHome = deal.guarantee_until !== null;
  // After the handover the same step means something else: the animal already lives with the buyer.
  const story = `${deal.viewer}_${deal.status}` as const;
  const deadline = deal.guarantee_until ?? deal.hold_until ?? deal.respond_by;
  const until = deadline ? new Date(deadline).toLocaleDateString(locale, { dateStyle: "long" }) : "";
  const amounts = [
    { label: t(adoption ? "fee" : "deposit"), value: deal.deposit },
    ...(adoption ? [] : [{ label: t("inPerson"), value: deal.price - deal.deposit }]),
    ...(owner && !adoption ? [{ label: t("commission"), value: deal.commission ?? 0 }, { label: t("payout"), value: deal.payout ?? 0 }] : []),
  ];

  return (
    <li className="py-6 space-y-4">
      <div className="flex gap-4">
        {deal.image ? <Photo src={deal.image} alt="" width={THUMB} height={THUMB} className="w-20 h-20 shrink-0 rounded-xl object-cover" />
          : <span className="w-20 h-20 shrink-0 rounded-xl bg-[var(--t-elevated)] flex items-center justify-center text-[var(--t-text-muted)]"><PawPrint size={24} aria-hidden /></span>}
        <div className="min-w-0">
          <h3 className="font-bold text-[var(--t-text)]">{deal.title[locale] || deal.title.en}</h3>
          <p className="text-sm text-[var(--t-text-secondary)]">{deal.counterpart}</p>
          {deal.client_rating && <ClientRating {...deal.client_rating} />}
          <p className="text-sm font-semibold text-[var(--t-accent-text)] mt-1">{deal.status === "guarantee" ? tg("status") : t(`status_${deal.status}`)}</p>
        </div>
      </div>
      <DealSteps status={deal.status} atHome={atHome} />
      <p className="text-sm text-[var(--t-text)] max-w-prose">{atHome && tg.has(story) ? tg(story, { date: until, rest: money(deal.price - deal.deposit) }) : t(story as "buyer_held", { date: until })}</p>
      {deal.guarantee && !atHome && <p className="text-sm font-semibold text-[var(--t-text)]">{tg("included", { days: GUARANTEE_DAYS })}</p>}
      {deal.status === "guarantee" && !owner && <Link href={`/${locale}/vets`} className="btn-secondary text-sm inline-flex">{tg("findVet")}</Link>}
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        {amounts.map(({ label, value }) => <div key={label}><dt className="text-sm text-[var(--t-text-muted)]">{label}</dt><dd className="font-semibold text-[var(--t-text)] tabular-nums">{money(value)}</dd></div>)}
      </dl>
      {deal.problem && <Quote label={t("problemTitle")} text={deal.problem} />}
      {deal.remedy && deal.problem && <Quote label={tg("remedyTitle")} text={tg(`remedy_${deal.remedy}`)} />}
      {deal.owner_reply && <Quote label={t("replyTitle")} text={deal.owner_reply} />}
      {deal.code && <BuyerHandover code={deal.code} guarantee={deal.guarantee} />}
      {deal.actions.includes("handover") && <OwnerHandover onSubmit={(code) => onAct("handover", code)} />}
      <div className="flex flex-wrap gap-2">
        {deal.actions.filter((action) => !WITH_FORM.includes(action)).map((action) => {
          const label = t(`act_${action}`, { amount: money(deal.deposit) });
          return (
            <ConfirmButton key={action} title={label} text={deal.guarantee && tg.has(`ask_${action}`) && (atHome || action === "confirm") ? tg(`ask_${action}` as "ask_refund", { rest: money(deal.price - deal.deposit) }) : t(`ask_${action}`)} confirmLabel={label} cancelLabel={t("back")} onConfirm={() => onAct(action)} className={PRIMARY.includes(action) ? "btn-primary" : "btn-secondary"}>{label}</ConfirmButton>
          );
        })}
      </div>
      {(["report", "reply"] as const).filter((kind) => deal.actions.includes(kind) && !(kind === "report" && atHome)).map((kind) => <NoteForm key={kind} kind={kind} onSubmit={(note) => onAct(kind, note)} />)}
      {atHome && deal.actions.includes("report") && <RemedyForm onSubmit={(note, remedy) => onAct("report", note, remedy)} />}
      {deal.review_target && <ReviewForm label={tr(owner ? "writeClient" : "write")} onSubmit={onReview} />}
    </li>
  );
}

function Quote({ label, text }: { label: string; text: string }) {
  return (
    <div className="max-w-prose text-sm">
      <p className="font-semibold text-[var(--t-text)]">{label}</p>
      <p className="mt-1 whitespace-pre-line text-[var(--t-text-secondary)]">{text}</p>
    </div>
  );
}
