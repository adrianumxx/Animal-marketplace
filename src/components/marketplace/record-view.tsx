"use client";

import { useEffect } from "react";
import { api } from "@/lib/api-client";

/** Counts the visit and fills "recently viewed". Losing one visit must never disturb the page. */
export function RecordView({ listingId }: { listingId: string }) {
  useEffect(() => { api.listings.get(listingId).catch(() => undefined); }, [listingId]);
  return null;
}
