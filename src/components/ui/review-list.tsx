import { useLocale, useTranslations } from "next-intl";
import { StarRating } from "@/components/ui/star-rating";

export interface PublicReview { id: string; rating: number; title: string; body: string; reviewer: { full_name: string }; verified: boolean | null; created_at: string }

export function ReviewList({ reviews, title, children }: { reviews: PublicReview[]; title: string; children?: React.ReactNode }) {
  const t = useTranslations("directory");
  const tr = useTranslations("reviews");
  const locale = useLocale();
  return (
    <section className="bg-[var(--t-surface)] rounded-2xl border border-[var(--t-border)] p-6">
      <h2 className="text-lg font-bold text-[var(--t-text)] mb-4">{title}</h2>
      {children}
      {reviews.length === 0 && <p className="text-sm text-[var(--t-text-secondary)]">{t("noReviews")}</p>}
      <ul className="divide-y divide-[var(--t-border)]">
        {reviews.map((review) => (
          <li key={review.id} className="py-4 first:pt-0 last:pb-0">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-[var(--t-text)]">{review.reviewer.full_name}</p>
              <StarRating rating={review.rating} size={13} />
            </div>
            <p className="text-xs text-[var(--t-text-muted)]">{new Date(review.created_at).toLocaleDateString(locale)}{review.verified !== null && `, ${tr(review.verified ? "proven" : "unproven")}`}</p>
            {review.title && <p className="text-sm font-semibold text-[var(--t-text)] mt-2">{review.title}</p>}
            <p className="text-sm text-[var(--t-text-secondary)] leading-relaxed mt-1">{review.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
