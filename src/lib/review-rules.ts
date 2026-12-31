// Pure rules for reviews: no database or framework imports, so they can be unit tested.
export const TARGET_KEYS = ["seller_id", "shelter_id", "vet_id", "client_id"] as const;
export type TargetKey = (typeof TARGET_KEYS)[number];
/** Who is being reviewed. Clients are users; the others are public profiles. */
export type ReviewTarget = { [K in TargetKey]: Record<K, string> }[TargetKey];
export const REVIEW_STATUSES = ["published", "pending", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

const ROUNDING = 100;

export function splitTarget(target: ReviewTarget): { key: TargetKey; id: string } {
  const [[key, id]] = Object.entries(target) as [TargetKey, string][];
  return { key, id };
}
export const targetKey = (target: ReviewTarget) => Object.entries(target)[0].join(":");

/** Vet visits often happen outside PawTrust, so an admin reads the reviews without proof first. */
export function reviewStatus(key: TargetKey, proven: boolean): ReviewStatus | null {
  if (proven) return "published";
  return key === "vet_id" ? "pending" : null;
}

/** A refund after a reported problem also counts, or a dishonest seller could never be reviewed. */
export function dealAllowsReview({ status, problem }: { status: string; problem: string | null }): boolean {
  return status === "completed" || (status === "refunded" && Boolean(problem));
}

export function averageRating(ratings: number[]): { rating: number; review_count: number } {
  if (ratings.length === 0) return { rating: 0, review_count: 0 };
  const average = ratings.reduce((sum, value) => sum + value, 0) / ratings.length;
  return { rating: Math.round(average * ROUNDING) / ROUNDING, review_count: ratings.length };
}

/** People still to review: each one once, whatever the number of deals or visits. */
export function openTargets<T extends { target: ReviewTarget }>(items: T[], reviewed: Set<string>): T[] {
  const unique = new Map(items.map((item) => [targetKey(item.target), item] as const).reverse());
  return items.filter((item) => unique.get(targetKey(item.target)) === item && !reviewed.has(targetKey(item.target)));
}
