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

export function verifyToken(token: string): SessionPayload | null {
  const secret = getSecret();
  try {
    return jwt.verify(token, secret) as SessionPayload;
  } catch {
    return null;
  }
}
