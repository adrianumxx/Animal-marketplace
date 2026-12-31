import jwt from "jsonwebtoken";

const MIN_SECRET_LENGTH = 16;
const EXPIRES_IN = "30d";
export const SESSION_COOKIE = "pt_session";

export interface SessionPayload {
  userId: string;
  email: string;
  role: string;
  /** Session version: older tokens stop working when the account raises it. */
  sv?: number;
}

/** No fallback: a secret published in the source would let anyone forge an admin session. */
function getSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters`);
  }
  return secret;
}

export function signToken(payload: SessionPayload): string {
  return jwt.sign(payload, getSecret(), { expiresIn: EXPIRES_IN });
}

const ADMIN_CLAIM = "admin-claim";

/** The email in a short-lived request signed by `npm run admin`, or null. A session token is not accepted. */
export function readAdminClaim(token: string): string | null {
  const secret = getSecret();
  try {
    const { email } = jwt.verify(token, secret, { audience: ADMIN_CLAIM, maxAge: "5m" }) as { email?: string };
    return email ?? null;
  } catch {
    return null;
  }
}

export function verifyToken(token: string): SessionPayload | null {
  const secret = getSecret();
  try {
    return jwt.verify(token, secret) as SessionPayload;
  } catch {
    return null;
  }
}
