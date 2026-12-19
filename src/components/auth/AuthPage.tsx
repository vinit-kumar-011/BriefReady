'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { BrandMark } from '@/components/brand/BrandMark';
import { AppButton } from '@/components/ui/app-button';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { browserAuth } from '@/lib/supabase/browser';

const field = 'br-motion-field br-field mt-2 bg-bg/80 placeholder:text-ink-muted/70';
function PasswordField({ id, label, value, onChange, signup, confirm = false, errorMessage = '' }: {
  id: string; label: string; value: string; onChange: (value: string) => void; signup: boolean; confirm?: boolean; errorMessage?: string;
}) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return <div>
    <label htmlFor={id} className="block text-sm font-semibold text-ink">{label}</label>
    <div className="relative">
      <input id={id} className={field + ' pr-12'} type={visible ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} required minLength={signup ? 8 : undefined} aria-invalid={confirm && errorMessage === 'Passwords do not match.' || undefined} aria-describedby={confirm && errorMessage === 'Passwords do not match.' ? 'auth-feedback' : undefined} value={value} onChange={e => onChange(e.target.value)} placeholder={confirm ? 'Re-enter your password' : signup ? 'Create a password' : 'Enter your password'} />
      <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible(v => !v)} className="absolute right-1 top-1/2 mt-1 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-primary-dark hover:bg-lavenderSoft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><Icon className="size-4" aria-hidden /></button>
    </div>
  </div>;
}

export function AuthPage() {
  const params = useSearchParams();
  const router = useRouter();
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [dismissCallback, setDismissCallback] = useState(false);
  const lock = useRef(false);
  const callbackMessage = !dismissCallback && params.get('auth') === 'failed' ? 'The confirmation link could not be verified. Please sign in or request a new account confirmation.' : !dismissCallback && params.get('auth') === 'unavailable' ? 'Authentication is unavailable. Please try again when the service is configured.' : '';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    setDismissCallback(true);
    setMessage('');
    if (signup && password !== confirmation) { setMessage('Passwords do not match.'); return; }
    lock.current = true;
    setBusy(true);
    try {
      const auth = browserAuth().auth;
      if (signup) {
        const { data, error } = await auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin + '/auth/callback' } });
        if (error) setMessage('Unable to create the account. Check your details or try signing in.');
        else if (data.session) router.push('/dashboard');
        else setMessage('Check your email for a confirmation link, if confirmation is required.');
      } else {
        const { error } = await auth.signInWithPassword({ email: email.trim(), password });
        if (error) setMessage('Unable to sign in. Check your credentials and email confirmation.');
        else router.push('/dashboard');
      }
    } catch { setMessage('Authentication is unavailable. Please try again.'); }
    finally { lock.current = false; setBusy(false); }
  }
  function toggleMode() {
    setSignup(s => !s); setPassword(''); setConfirmation(''); setMessage(''); setDismissCallback(true);
  }
  return <div className="relative isolate flex min-h-screen flex-col overflow-hidden bg-gradient-soft">
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute -left-32 -top-16 size-72 rounded-full bg-accent/70 blur-2xl" />
      <div className="absolute -right-40 top-1/3 size-96 rounded-full bg-primary/15 blur-3xl" />
      <div className="absolute -bottom-24 -left-24 size-80 rounded-full bg-accent/50 blur-3xl" />
      <div className="absolute -right-28 top-16 hidden size-[27rem] rounded-full border border-primary/20 sm:block" />
      <div className="absolute -left-24 bottom-12 hidden size-80 rounded-full border border-primary/20 sm:block" />
      <span className="absolute left-[12%] top-[24%] hidden text-3xl text-primary/50 md:block">✦</span>
      <span className="absolute bottom-[19%] right-[12%] hidden text-3xl text-primary/50 md:block">✦</span>
    </div>
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-5 sm:px-8">
      <Link href="/" aria-label="BriefReady home"><BrandLogo /></Link>
      <div className="flex items-center gap-2"><ThemeToggle /><Link href="/" className="br-motion-button inline-flex items-center gap-2 rounded-full bg-gradient-primary px-4 py-2.5 text-xs font-semibold text-white shadow-pop sm:text-sm"><ArrowLeft aria-hidden className="size-4" /><span className="hidden sm:inline">Back to Home</span><span className="sm:hidden">Home</span></Link></div>
    </header>
    <main className="flex flex-1 items-center justify-center px-4 pb-12 pt-4 sm:py-10">
      <section aria-labelledby="auth-heading" className="br-motion-enter w-full max-w-[440px] rounded-[28px] border border-line bg-surface/85 p-6 shadow-pop backdrop-blur-xl sm:p-9">
        <div className="flex flex-col items-center text-center">
          <div aria-hidden className="mb-3 flex items-center gap-2 text-accent"><span className="font-display text-5xl">{'{'}</span><BrandMark className="size-12 text-primary" /><span className="font-display text-5xl">{'}'}</span></div>
          <span className="rounded-full bg-lavenderSoft px-4 py-1.5 text-xs font-semibold text-primary-dark">✦ Turn Chaos into Clarity</span>
          <h1 id="auth-heading" className="mt-4 font-display text-4xl leading-tight text-sidebar">{signup ? 'Create your ' : 'Welcome '}<em className="text-primary">{signup ? 'account.' : 'back.'}</em></h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">{signup ? 'Start turning vague requests into project-ready briefs.' : 'Sign in to continue building clearer, stronger project briefs.'}</p>
        </div>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <fieldset disabled={busy} className="space-y-4">
            <div><label htmlFor="auth-email" className="block text-sm font-semibold text-ink">Email address</label><input id="auth-email" className={field} type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></div>
            <PasswordField key={signup ? 'new' : 'current'} id="auth-password" label="Password" value={password} onChange={setPassword} signup={signup} />
            {signup && <PasswordField id="auth-confirm" label="Confirm password" value={confirmation} onChange={setConfirmation} signup confirm errorMessage={message} />}
          </fieldset>
          {(message || callbackMessage) && <p id="auth-feedback" role="status" className="rounded-xl bg-lavenderSoft/60 p-3 text-sm text-primary-dark">{message || callbackMessage}</p>}
          <AppButton type="submit" loading={busy} className="h-12 w-full rounded-full">{signup ? 'Create account' : 'Sign in'}<ArrowRight aria-hidden className="size-4" /></AppButton>
        </form>
        <div aria-hidden className="my-5 flex items-center gap-3 text-xs text-ink-muted"><span className="h-px flex-1 bg-line" />OR<span className="h-px flex-1 bg-line" /></div>
        <p className="text-center text-sm text-ink-muted">{signup ? 'Already have an account? ' : 'New to BriefReady? '}<button type="button" disabled={busy} onClick={toggleMode} className="font-semibold text-primary-dark hover:underline disabled:opacity-60">{signup ? 'Log in' : 'Sign up'}</button></p>
      </section>
    </main>
  </div>;
}
