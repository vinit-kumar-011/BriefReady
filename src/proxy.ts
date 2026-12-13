import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// UI route guard only. Backend handlers must independently verify identity and ownership.
// Public questionnaire and all API routes are deliberately outside this matcher.
export async function proxy(request: NextRequest) {
  const unavailable = () => NextResponse.redirect(new URL('/login?auth=unavailable', request.url));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return unavailable();
  let response = NextResponse.next({ request });
  try {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values) {
          values.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    const { data: { user }, error } = await supabase.auth.getUser();
    if (!user || error) {
      const redirect = NextResponse.redirect(new URL('/login', request.url));
      response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie));
      return redirect;
    }
    return response;
  } catch { return unavailable(); }
}

export const config = { matcher: ['/dashboard/:path*', '/jobs/:path*'] };
