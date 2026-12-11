import { createBrowserClient } from '@supabase/ssr';

// Frontend Auth only (sign up, sign in, sign out). Never read application tables from the browser.
export const browserAuth = () =>
  createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
