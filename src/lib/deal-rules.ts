// Pure rules for Safe Deals: no database or framework imports, so they can be unit tested.
export const DEAL_STATUSES = ["requested", "accepted", "held", "guarantee", "disputed", "completed", "refunded", "declined", "cancelled", "expired"] as const;
export type DealStatus = (typeof DEAL_STATUSES)[number];
export const DEAL_ACTIONS = ["accept", "decline", "cancel", "pay", "confirm", "handover", "report", "reply", "settle", "refund", "release"] as const;
export type DealAction = (typeof DEAL_ACTIONS)[number];
/** What a buyer can ask for under the health guarantee. */
export const REMEDIES = ["treatment", "refund", "exchange"] as const;
export type Remedy = (typeof REMEDIES)[number];
export type DealActor = "buyer" | "owner" | "admin";
export type DealKind = "sale" | "adoption";

/** Part of the price a buyer pays online; the rest is paid to the seller in person. */
export const DEPOSIT_RATE = 0.2;
/** What PawTrust keeps of the full price, for every seller. It comes out of the deposit. */
export const COMMISSION_RATE = 0.06;
/** Fixed service fee for an adoption, in cents. */
export const ADOPTION_FEE = 1000;
/** Shorter than the 90 days a payment provider can hold money in Europe. */
export const HOLD_DAYS = 60;
/** Optional health guarantee: the deposit stays on hold this long after the handover. */
export const GUARANTEE_DAYS = 30;
/** Less time for the visit, so visit, guarantee and a dispute together stay under the 90 days. */
const GUARANTEE_HOLD_DAYS = 45;
/** Unanswered requests and unpaid reservations close by themselves, so nobody blocks an animal. */
export const ANSWER_DAYS = 3;
export const PAY_DAYS = 2;
export const CODE_LENGTH = 6;
export const MAX_CODE_ATTEMPTS = 5;

const CENTS = 100;
const DAY_MS = 86_400_000;
const LOCAL_HOSTS = ["127.0.0.1", "localhost", "[::1]"];

interface Rule { by: DealActor[]; from: DealStatus[]; to: DealStatus }
const RULES: Record<DealAction, Rule> = {
  accept: { by: ["owner"], from: ["requested"], to: "accepted" },
  decline: { by: ["owner"], from: ["requested", "accepted"], to: "declined" },
  cancel: { by: ["buyer"], from: ["requested", "accepted"], to: "cancelled" },
  pay: { by: ["buyer"], from: ["accepted"], to: "held" },
  confirm: { by: ["buyer"], from: ["held"], to: "completed" },
  // The buyer gives the code to the owner in person, so the owner can only close the deal at the handover.
  handover: { by: ["owner"], from: ["held"], to: "completed" },
  report: { by: ["buyer"], from: ["held", "guarantee"], to: "disputed" },
  reply: { by: ["owner"], from: ["disputed"], to: "disputed" },
  // The buyer says the problem is solved; nextDealStatus finds the step to go back to.
  settle: { by: ["buyer"], from: ["disputed"], to: "held" },
  refund: { by: ["owner", "admin"], from: ["held", "guarantee", "disputed"], to: "refunded" },
  release: { by: ["admin"], from: ["disputed", "held"], to: "completed" },
};

const OPEN: DealStatus[] = ["requested", "accepted", "held", "guarantee", "disputed"];
const RESERVING: DealStatus[] = ["accepted", "held", "guarantee", "disputed"];
export const isOpen = (status: DealStatus) => OPEN.includes(status);
/** A listing can have many requests, but only one reservation. */
export const isReserving = (status: DealStatus) => RESERVING.includes(status);

export interface DealState { status: DealStatus; holdUntil: Date | null; respondBy?: Date | null; guarantee?: boolean; guaranteeUntil?: Date | null }

export function isExpired({ status, respondBy, guaranteeUntil: covered }: DealState, now: Date): boolean {
  if (status === "guarantee") return !covered || covered <= now;
  return (status === "requested" || status === "accepted") && Boolean(respondBy && respondBy <= now);
}

export function isOverdue({ status, holdUntil }: DealState, now: Date): boolean {
  return status === "held" && holdUntil !== null && holdUntil <= now;
}

/** The status an action leads to, or null when this person cannot do it now. */
export function nextDealStatus(deal: DealState, action: DealAction, actor: DealActor, now: Date): DealStatus | null {
  const rule = RULES[action];
  if (isExpired(deal, now)) return null;
  if (!rule.by.includes(actor) || !rule.from.includes(deal.status)) return null;
  // PawTrust only decides when there is a problem or the time is up.
  if (actor === "admin" && deal.status === "held" && !isOverdue(deal, now)) return null;
  if (actor === "admin" && deal.status === "guarantee") return null;
  if (action === "settle") return afterSettling(deal, now);
  return deal.guarantee && (action === "confirm" || action === "handover") ? "guarantee" : rule.to;
}

function afterSettling({ guaranteeUntil: covered }: DealState, now: Date): DealStatus {
  if (!covered) return "held";
  return covered > now ? "guarantee" : "completed";
}

export function allowedActions(deal: DealState, actor: DealActor, now: Date): DealAction[] {
  return DEAL_ACTIONS.filter((action) => nextDealStatus(deal, action, actor, now) !== null);
}

const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);
export const holdUntil = (paidAt: Date, guarantee = false) => addDays(paidAt, guarantee ? GUARANTEE_HOLD_DAYS : HOLD_DAYS);
export const guaranteeUntil = (handedOverAt: Date) => addDays(handedOverAt, GUARANTEE_DAYS);

/** When the other person has to act, for the steps that expire. */
export function respondBy(status: DealStatus, now: Date): Date | null {
  if (status === "requested") return addDays(now, ANSWER_DAYS);
  return status === "accepted" ? addDays(now, PAY_DAYS) : null;
}

export interface DealAmounts { deposit: number; commission: number; payout: number }

/** All amounts are in cents. The commission comes out of the deposit, so it can never be larger. */
export function dealAmounts(kind: DealKind, price: number): DealAmounts {
  if (kind === "adoption") return { deposit: ADOPTION_FEE, commission: ADOPTION_FEE, payout: 0 };
  const wholeEuros = Math.max(1, Math.round((price * DEPOSIT_RATE) / CENTS)) * CENTS;
  const deposit = Math.min(price, wholeEuros);
  const commission = Math.min(deposit, Math.round(price * COMMISSION_RATE));
  return { deposit, commission, payout: deposit - commission };
}

/** Simulated payments must never touch real customers: only a database on this computer is accepted. */
export function isLocalDatabase(uri: string | undefined): boolean {
  const hosts = /^mongodb:\/\/(?:[^@/]*@)?([^/?]+)/.exec(uri ?? "")?.[1].split(",") ?? [];
  return hosts.length > 0 && hosts.every((host) => LOCAL_HOSTS.includes(host.replace(/:\d+$/, "")));
}
