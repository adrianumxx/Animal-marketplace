import { isLocalDatabase } from "@/lib/deal-rules";

const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 10_000;
export const CONFIRM_EMAIL = "Confirm your email address first. You can send the link again from your account.";
interface Mail { to: string; subject: string; text: string }

const provider = () => {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  return key && from && !key.includes("placeholder") ? { key, from } : null;
};
const isLocal = () => isLocalDatabase(process.env.MONGODB_URI);

/** Without a provider, emails can only be read in the server log of a local test copy. */
export const mailReady = () => Boolean(provider()) || isLocal();

export async function sendMail(mail: Mail): Promise<void> {
  const service = provider();
  if (!service) {
    if (!isLocal()) throw new Error("Email is not configured");
    process.stdout.write(`[local mail] ${JSON.stringify(mail)}\n`);
    return;
  }
  const res = await fetch(RESEND_URL, {
    method: "POST", signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { Authorization: `Bearer ${service.key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: service.from, ...mail }),
  });
  if (!res.ok) throw new Error(`Email provider answered ${res.status}`);
}
