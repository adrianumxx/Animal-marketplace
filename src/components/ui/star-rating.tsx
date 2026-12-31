import { Star } from "lucide-react";

const MAX_STARS = 5;

export function StarRating({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span role="img" aria-label={`${rating} / ${MAX_STARS}`} className="inline-flex items-center gap-0.5">
      {Array.from({ length: MAX_STARS }, (_, index) => (
        <Star key={index} size={size} aria-hidden className={index < Math.round(rating) ? "fill-current text-[var(--t-gold-text)]" : "text-[var(--t-border-hover)]"} />
      ))}
    </span>
  );
}
