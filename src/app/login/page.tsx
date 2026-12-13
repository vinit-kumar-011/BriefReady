import { Suspense } from 'react';
import { AuthPage } from '@/components/auth/AuthPage';

export default function LoginPage() {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center text-ink-muted">Loading sign in…</main>}><AuthPage /></Suspense>;
}
