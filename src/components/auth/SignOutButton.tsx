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
    setBusy(true); setError('');
    try {
      const { error } = await browserAuth().auth.signOut({ scope: 'local' });
      if (error) throw error;
      window.location.replace('/login');
    } catch { setError('Unable to sign out. Please retry.'); }
    finally { lock.current = false; setBusy(false); }
  }
  return <div className="mt-4">
    <button type="button" disabled={busy} onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-white/80 hover:bg-white/10 disabled:opacity-60"><LogOut aria-hidden className="size-4" />{busy ? 'Signing out…' : 'Sign out'}</button>
    {error && <p role="alert" className="mt-2 text-xs text-white/90">{error}</p>}
  </div>;
}
