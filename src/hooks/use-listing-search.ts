"use client";

import { useCallback, useEffect, useState } from "react";
import { api, type ListingsResponse } from "@/lib/api-client";
import { toApiParams, type SearchFilters } from "@/lib/search-params";

const PAGE_SIZE = 24;

export function useListingSearch(filters: SearchFilters) {
  const query = JSON.stringify({ page_size: PAGE_SIZE, type: "sale", ...toApiParams(filters) });
  const [attempt, setAttempt] = useState(0);
  const key = `${attempt}:${query}`;
  const [state, setState] = useState<{ key: string; data: ListingsResponse | null; error: string }>({ key: "", data: null, error: "" });

  useEffect(() => {
    let current = true; // a slow, older answer must not replace a newer one
    api.listings.search(JSON.parse(query))
      .then((data) => { if (current) setState({ key, data, error: "" }); })
      .catch((error: Error) => { if (current) setState({ key, data: null, error: error.message }); });
    return () => { current = false; };
  }, [key, query]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { data: state.data, error: state.key === key ? state.error : "", loading: state.key !== key, retry };
}
