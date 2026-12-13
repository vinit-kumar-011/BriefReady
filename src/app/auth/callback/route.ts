import { NextResponse } from 'next/server';
import { authClient } from '@/lib/supabase/server';

// Use the configured canonical origin. Reject cross-origin return paths and failed exchanges.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = new URL(process.env.APP_URL ?? url.origin).origin;
  const code = url.searchParams.get('code');
  const next = url.searchParams.get('next');
  let destination = new URL('/dashboard', origin);
  if (next?.startsWith('/') && !next.startsWith('//')) {
    const candidate = new URL(next, origin);
    if (candidate.origin === origin) destination = candidate;
  }

  if (code) {
    try {
      const supabase = await authClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(destination);
    } catch { /* failed or unavailable Auth: return to the sign-in page */ }
  }
  return NextResponse.redirect(new URL('/login?auth=failed', origin));
}
