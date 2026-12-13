import 'server-only';
import { RATE_LIMITS } from '@/lib/contracts/protocol';
import { admin } from '@/lib/supabase/admin';
import { AppError } from './errors';
import { hashIp } from './tokens';

function secondsUntilWindowEnds(): number {
  const s = 60 - new Date().getUTCSeconds();
  return Math.min(60, Math.max(1, s));
}

/** Durable 60-second window in Postgres (br_rate_limit). false -> 429. error/null -> 503 (fail closed). */
export async function enforceLimit(key: string, limit: number): Promise<void> {
  const { data, error } = await admin.rpc('br_rate_limit', { p_key: key, p_limit: limit });
  if (error || data === null || data === undefined) {
    throw new AppError('TEMPORARY_UNAVAILABLE', undefined, { retryable: true });
  }
  if (data === false) {
    throw new AppError('RATE_LIMITED', undefined, { retryAfterSeconds: secondsUntilWindowEnds() });
  }
}

/**
 * Client IP from the platform. On Vercel, x-real-ip / the first x-forwarded-for entry is set by
 * the platform edge. If neither exists we use one shared 'unknown' bucket (conservative).
 * The raw IP is never stored: only a salted hash.
 */
export function clientIpKey(req: Request): string {
  const salt = process.env.RATE_LIMIT_SALT;
  if (!salt) throw new AppError('TEMPORARY_UNAVAILABLE');
  const ip =
    req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
  return hashIp(ip, salt);
}

// Canonical keys from the blueprint (section 5.2).
export const limitAi = (ownerId: string) => enforceLimit(`ai:${ownerId}`, RATE_LIMITS.aiPerOwner);
export const limitPublicRead = (req: Request) =>
  enforceLimit(`qread:${clientIpKey(req)}`, RATE_LIMITS.publicReadPerIp);
export const limitPublicSubmitIp = (req: Request) =>
  enforceLimit(`qsubmit:${clientIpKey(req)}`, RATE_LIMITS.publicSubmitPerIp);
export const limitPublicSubmitToken = (tokenHash: string) =>
  enforceLimit(`qtoken:${tokenHash}`, RATE_LIMITS.publicSubmitPerToken);
