import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Preserve backend session refresh. Only protected UI paths redirect;
// API authorization and ownership are independently checked by backend handlers.
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const protectedUI = path === '/dashboard' || path.startsWith('/dashboard/') ||
    path === '/jobs' || path.startsWith('/jobs/');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const unavailable = () => NextResponse.redirect(new URL('/login?auth=unavailable', request.url));
  let response = NextResponse.next({ request });
  if (!url || !key) return protectedUI ? unavailable() : response;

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
    if (protectedUI && (!user || error)) {
      const status = (error as { status?: number } | null)?.status;
      const target = error && (status === undefined || status === 0 || status >= 500)
        ? '/login?auth=unavailable' : '/login';
      const redirect = NextResponse.redirect(new URL(target, request.url));
      response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie));
      return redirect;
    }
    return response;
  } catch {
    // API routes retain their typed JSON error handling; never redirect an API call.
    return protectedUI ? unavailable() : response;
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|q/|api/q/).*)'],
};
