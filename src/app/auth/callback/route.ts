import { NextResponse } from 'next/server';
import { authClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = new URL(process.env.APP_URL ?? url.origin).origin;
  const code = url.searchParams.get('code');
  if (code) {
    const supabase = await authClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL('/dashboard', origin));
  }
  return NextResponse.redirect(new URL('/login?auth=failed', origin));
}
