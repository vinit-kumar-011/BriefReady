'use client';
import Link from 'next/link';
import { useState, useRef, type FormEvent } from 'react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { AppButton } from '@/components/ui/app-button';
import { browserAuth } from '@/lib/supabase/browser';

export default function LoginPage() {
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      const auth = browserAuth().auth;
      if (signup) {
        const { data, error } = await auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin + '/auth/callback' } });
        if (error) setMessage('Unable to create the account. Check your details or try signing in.');
        else if (data.session) window.location.assign('/dashboard');
        else setMessage('Check your email for a confirmation link, if confirmation is required.');
      } else {
        const { error } = await auth.signInWithPassword({ email: email.trim(), password });
        if (error) setMessage('Unable to sign in. Check your credentials and email confirmation.');
        else window.location.assign('/dashboard');
      }
    } catch { setMessage('Authentication is unavailable. Please try again.'); }
    finally { lock.current = false; setBusy(false); }
  }
  const field = 'mt-2 w-full rounded-xl border border-line bg-bg p-3 text-ink';
  return <main className="flex min-h-screen flex-col items-center justify-center bg-bg p-6">
    <Link href="/" aria-label="BriefReady home"><BrandLogo /></Link>
    <section className="mt-8 w-full max-w-md rounded-card border border-line bg-surface p-8 shadow-card">
      <h1 className="font-display text-3xl text-sidebar">{signup ? 'Create your account' : 'Welcome back'}</h1>
      <p className="mt-2 text-sm text-ink-muted">Your private project workspace.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-sm font-semibold text-ink">Email<input className={field} type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label className="block text-sm font-semibold text-ink">Password<input className={field} type="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={signup ? 8 : undefined} value={password} onChange={e => setPassword(e.target.value)} /></label>
        {message && <p role="status" className="text-sm text-ink-muted">{message}</p>}
        <AppButton type="submit" loading={busy} className="w-full">{signup ? 'Create account' : 'Sign in'}</AppButton>
      </form>
      <button type="button" disabled={busy} onClick={() => { setSignup(s => !s); setMessage(''); setPassword(''); }} className="mt-5 text-sm font-semibold text-primary underline">{signup ? 'Already have an account? Sign in' : 'New to BriefReady? Create an account'}</button>
    </section>
  </main>;
}
