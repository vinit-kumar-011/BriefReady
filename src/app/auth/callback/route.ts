import { NextResponse } from 'next/server';
import { authClient } from '@/lib/supabase/server';

// Only needed if email confirmation or magic links are switched on.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const appOrigin = new URL(process.env.APP_URL!).origin;
  const code = url.searchParams.get('code');
  const next = url.searchParams.get('next') ?? '/';
  // Only same-origin relative paths; never '//evil.com' or full URLs.
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/';

  if (code) {
    const supabase = await authClient();
    await supabase.auth.exchangeCodeForSession(code);
  }
  return NextResponse.redirect(new URL(safeNext, appOrigin));
}
