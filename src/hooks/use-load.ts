"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { ApiError } from "@/lib/api-client";
import { currentLoginPath } from "@/lib/return-to";

const NO_PROFILE_STATUSES = [403, 404];

/** Loads private data: signed-out people go to login, people without this profile go to their account. */
export function useLoad<T>(load: () => Promise<T>) {
  const locale = useLocale();
  const router = useRouter();
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      setData(await load());
      setFailed(false);
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      if (status === 401) router.replace(currentLoginPath(locale));
      else if (NO_PROFILE_STATUSES.includes(status)) router.replace(`/${locale}/account`);
      else setFailed(true);
    }
  }, [load, locale, router]);

  useEffect(() => {
    const first = setTimeout(reload, 0);
    return () => clearTimeout(first);
  }, [reload]);

  return { data, failed, reload, setData };
}
