import 'server-only';
import { createHash, randomBytes } from 'node:crypto';

/** 32 random bytes -> 43-character base64url token. Shown once, never stored. */
export const newToken = () => randomBytes(32).toString('base64url');

export const validToken = (s: string | undefined): s is string => typeof s === 'string' && /^[A-Za-z0-9_-]{43}$/.test(s);

/** Lowercase hex SHA-256. Only this goes into questionnaires.token_hash. */
export const hashToken = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

export const hashIp = (ip: string, salt: string) =>
  createHash('sha256').update(salt).update('\0').update(ip).digest('hex');

/** The share URL, built only from the configured APP_URL (never from the Host header). */
export function shareUrl(token: string): string {
  const base = new URL(process.env.APP_URL!);
  return new URL(`/q/${encodeURIComponent(token)}`, base.origin).toString();
}
