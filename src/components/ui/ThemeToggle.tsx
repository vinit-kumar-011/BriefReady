'use client';

import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';
import { getTheme, getServerTheme, setTheme, subscribeTheme } from '@/lib/theme';

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribeTheme, getTheme, getServerTheme) === 'dark';
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={dark}
      title={label}
      onClick={() => setTheme(getTheme() === 'dark' ? 'light' : 'dark')}
      className="br-motion-button relative inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-surface text-primary-dark shadow-card transition-colors hover:border-accent hover:bg-lavenderSoft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
    >
      <Sun aria-hidden className="br-theme-sun size-[18px]" />
      <Moon aria-hidden className="br-theme-moon size-[18px]" />
    </button>
  );
}
