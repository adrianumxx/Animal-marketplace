/** Turn on only once a real checkout exists: no part of the app charges money yet. */
export function paymentsEnabled(): boolean {
  return process.env.PAYMENTS_ENABLED === "true";
}
