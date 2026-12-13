import { NextResponse } from 'next/server';
import { authClient } from '@/lib/supabase/server';

// Only needed if email confirmation or magic links are switched on.

const DEFAULT_NEXT = '/dashboard';

// Only same-origin paths. Parsed with URL so '//evil.com', '/\evil.com',
// '/.//evil.com' and full URLs to other sites always fall back to the dashboard.
function safeNextPath(raw: string | null, appOrigin: string): string {
  if (!raw || !raw.startsWith('/')) return DEFAULT_NEXT;
  try {
    const target = new URL(raw, appOrigin);
    if (target.origin !== appOrigin) return DEFAULT_NEXT;
    if (target.pathname.startsWith('//')) return DEFAULT_NEXT;
    return target.pathname + target.search + target.hash;
  } catch {
    return DEFAULT_NEXT;
  }
}

function redirectWithError(appOrigin: string, reason: string) {
  const to = new URL('/login', appOrigin);
  to.searchParams.set('auth', 'failed');
  to.searchParams.set('auth_error', reason);
  return NextResponse.redirect(to);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const appOrigin = new URL(process.env.APP_URL ?? url.origin).origin;

  // Supabase adds ?error=... when the email link is invalid or expired.
  if (url.searchParams.get('error')) return redirectWithError(appOrigin, 'link_invalid');

  const code = url.searchParams.get('code');
  if (!code) return redirectWithError(appOrigin, 'missing_code');

  const next = safeNextPath(url.searchParams.get('next'), appOrigin);

  try {
    const supabase = await authClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return redirectWithError(appOrigin, 'exchange_failed');
  } catch {
    return redirectWithError(appOrigin, 'exchange_failed');
  }

  return NextResponse.redirect(new URL(next, appOrigin));
}