'use client';

import { useRef, useState } from 'react';
import { LogOut } from 'lucide-react';
import { browserAuth } from '@/lib/supabase/browser';

export function SignOutButton() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function signOut() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const { error } = await browserAuth().auth.signOut({ scope: 'local' });
      if (error) throw error;
      window.location.replace('/login');
    } catch {
      setError('Unable to sign out. Please retry.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        disabled={busy}
        onClick={signOut}
        aria-label={busy ? 'Signing out' : 'Sign out'}
        title={busy ? 'Signing out' : 'Sign out'}
        className="br-motion-button inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-line bg-surface px-3 text-sm font-semibold text-ink-muted transition-colors hover:border-accent hover:bg-lavenderSoft hover:text-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-60"
      >
        <LogOut aria-hidden className="size-4" />
        <span className="hidden sm:inline">{busy ? 'Signing out…' : 'Sign out'}</span>
      </button>
      {error && (
        <p role="alert" className="absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-line bg-surface p-3 text-xs text-ink shadow-pop">
          {error}
        </p>
      )}
    </div>
  );
}
