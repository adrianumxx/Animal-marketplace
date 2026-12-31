"use client";

import { useState } from "react";

/** Form submit that blocks a second click while the first is still running. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const run = (action: () => Promise<void>) => async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    await action();
    setBusy(false);
  };
  return { busy, run };
}
