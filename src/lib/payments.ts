import { isLocalDatabase } from "@/lib/deal-rules";

/** Turn on only once a real checkout exists: no part of the app charges money yet. */
export function paymentsEnabled(): boolean {
  return process.env.PAYMENTS_ENABLED === "true";
}

/** Whether anything can be bought. Simulated purchases exist only on a local test copy. */
export const chargesMode = () => safeDealMode();

/** "test" simulates payments; there is no live mode until a payment provider is connected. */
export function safeDealMode(): "off" | "test" {
  return process.env.SAFE_DEAL_MODE === "test" && isLocalDatabase(process.env.MONGODB_URI) ? "test" : "off";
}
