// Pure rules for what sellers and vets pay for. Prices are in cents and are a proposal: change them here.
const DAY_MS = 86_400_000;

export const FEATURE_OFFERS = [{ days: 7, price: 900 }, { days: 30, price: 2900 }] as const;
export const VET_SUBSCRIPTION = { days: 30, price: 2900 } as const;
export const VET_TRIAL_DAYS = 90;

/** Time already paid for is never lost when someone renews early. */
export function extendFrom(until: Date | null, days: number, now: Date): Date {
  const start = isRunning(until, now) && until ? until : now;
  return new Date(start.getTime() + days * DAY_MS);
}

export const isRunning = (until: Date | null | undefined, now: Date) => Boolean(until && until.getTime() > now.getTime());

export const featureOffer = (days: number) => FEATURE_OFFERS.find((offer) => offer.days === days) ?? null;
