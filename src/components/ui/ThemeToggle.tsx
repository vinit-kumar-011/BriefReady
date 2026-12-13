'use client';

import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';
import { getTheme, getServerTheme, setTheme, subscribeTheme } from '@/lib/theme';

export function ThemeToggle({ sidebar = false }: { sidebar?: boolean }) {
  const dark = useSyncExternalStore(subscribeTheme, getTheme, getServerTheme) === 'dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return <button type="button" aria-label={label} title={label} onClick={() => setTheme(getTheme() === 'dark' ? 'light' : 'dark')}
    className={sidebar ? 'br-motion-button mt-4 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-white/80 hover:bg-white/10' : 'br-motion-button inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface/80 text-primary-dark hover:bg-lavenderSoft'}>
    <Sun aria-hidden className="br-theme-sun size-[18px]" />
    <Moon aria-hidden className="br-theme-moon size-[18px]" />
    {sidebar && <><span className="br-theme-sun">Light mode</span><span className="br-theme-moon">Dark mode</span></>}
  </button>;
}
