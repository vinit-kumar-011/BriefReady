'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { FileCheck2, Menu, X } from 'lucide-react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

// Key the drawer state by route so history navigation resets it without a state-sync effect.
export function MobileNav({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return <MobileNavAtPath key={pathname}>{children}</MobileNavAtPath>;
}

function MobileNavAtPath({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur lg:hidden">
        <span className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-primary text-white">
            <FileCheck2 aria-hidden className="h-4 w-4" />
          </span>
          <span className="font-display text-lg text-primary-dark">BriefReady</span>
        </span>
        <div className="flex items-center gap-2"><ThemeToggle />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open navigation"
          aria-expanded={open}
          aria-controls="mobile-nav"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-primary-dark hover:bg-lavenderSoft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Menu aria-hidden className="h-5 w-5" />
        </button></div>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
            className="br-motion-fade absolute inset-0 bg-sidebar/60 backdrop-blur-sm"
          />
          <aside
            id="mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            onClick={(event) => {
              if ((event.target as HTMLElement).closest('a')) setOpen(false);
            }}
            className="br-motion-drawer relative flex h-full w-72 max-w-[85%] flex-col bg-gradient-sidebar p-5 text-white shadow-pop"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-xl text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X aria-hidden className="h-5 w-5" />
            </button>
            {children}
          </aside>
        </div>
      )}
    </>
  );
}
