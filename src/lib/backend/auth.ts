import 'server-only';
import { authClient } from '@/lib/supabase/server';
import { AppError } from './errors';

/**
 * Returns the VERIFIED owner id from the Supabase Auth cookie.
 * - no user / invalid session  -> 401 UNAUTHORIZED
 * - Auth service down          -> 503 TEMPORARY_UNAVAILABLE (fail closed)
 * Never trust an owner id from the request body. Never use getSession() for this.
 */
export async function requireOwnerId(): Promise<string> {
  let result;
  try {
    const supabase = await authClient();
    result = await supabase.auth.getUser();
  } catch {
    throw new AppError('TEMPORARY_UNAVAILABLE', undefined, { retryable: true });
  }
  const { data, error } = result;
  if (error) {
    const status = (error as { status?: number }).status ?? 0;
    if (status === 0 || status >= 500) throw new AppError('TEMPORARY_UNAVAILABLE', undefined, { retryable: true });
    throw new AppError('UNAUTHORIZED');
  }
  if (!data.user?.id) throw new AppError('UNAUTHORIZED');
  return data.user.id;
}
