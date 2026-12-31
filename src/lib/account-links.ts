import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { getTranslations } from "next-intl/server";
import { sendMail } from "@/lib/mail";
import { User } from "@/lib/models";

const HOUR_MS = 3_600_000;
const HASH_ROUNDS = 10;
const LINKS = {
  reset: { hours: 1, page: "reset-password", hash: "reset_hash", expires: "reset_expires" },
  verify: { hours: 48, page: "verify-email", hash: "verify_hash", expires: "verify_expires" },
} as const;
type LinkKind = keyof typeof LINKS;

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

/** Only the digest is stored, so a leaked database contains no usable link. */
export async function sendAccountLink(kind: LinkKind, user: { id: string; email: string }, locale: string): Promise<void> {
  const { hours, page, hash, expires } = LINKS[kind];
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const token = randomBytes(32).toString("hex");
  await User.updateOne({ _id: user.id }, { $set: { [hash]: digest(token), [expires]: new Date(Date.now() + hours * HOUR_MS) } });
  const t = await getTranslations({ locale, namespace: "mail" });
  // After the #, the token never reaches server logs or other sites.
  await sendMail({ to: user.email, subject: t(`${kind}Subject`), text: t(`${kind}Text`, { link: `${base}/${locale}/${page}#${token}` }) });
}

const live = (kind: LinkKind, token: string) => ({ [LINKS[kind].hash]: digest(token), [LINKS[kind].expires]: { $gt: new Date() } });

/** Each link works once. Changing the password signs out every device. */
export async function resetPassword(token: string, password: string): Promise<boolean> {
  const password_hash = await bcrypt.hash(password, HASH_ROUNDS);
  const updated = await User.updateOne(live("reset", token), {
    $set: { password_hash, email_verified: true }, $inc: { session_version: 1 }, $unset: { reset_hash: "", reset_expires: "" },
  });
  return updated.modifiedCount === 1;
}

export async function verifyEmail(token: string): Promise<boolean> {
  const updated = await User.updateOne(live("verify", token), { $set: { email_verified: true }, $unset: { verify_hash: "", verify_expires: "" } });
  return updated.modifiedCount === 1;
}
