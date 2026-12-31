"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { ReviewInput } from "@/components/reviews/review-form";
import { api } from "@/lib/api-client";
import type { ReviewTarget } from "@/lib/review-rules";

/** Sends a review and says whether it is already public. Returns false when it was refused. */
export function useSendReview() {
  const t = useTranslations("reviews");
  return async (target: ReviewTarget, review: ReviewInput): Promise<boolean> => {
    try {
      const { status } = await api.reviews.create({ ...target, ...review });
      toast.success(t(status === "pending" ? "sentPending" : "sentPublished"));
      return true;
    } catch (error) {
      toast.error((error as Error).message);
      return false;
    }
  };
}
