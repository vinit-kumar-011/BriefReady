'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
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
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    else if (!open && dialog?.open) dialog.close();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur lg:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-primary text-white">
            <FileCheck2 aria-hidden className="h-4 w-4" />
          </span>
          <span className="truncate font-display text-lg text-primary-dark">BriefReady</span>
        </span>
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open navigation"
            aria-expanded={open}
            aria-controls="mobile-nav-dialog"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-primary-dark hover:bg-lavenderSoft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Menu aria-hidden className="h-5 w-5" />
          </button>
        </div>
      </header>

      <dialog
        ref={dialogRef}
        id="mobile-nav-dialog"
        aria-labelledby="mobile-nav-heading"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          const target = event.target as HTMLElement;
          if (target === event.currentTarget || target.closest('a')) dialogRef.current?.close();
        }}
        className="br-motion-dialog fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-visible border-0 bg-transparent p-0 text-white backdrop:bg-sidebar/60 backdrop:backdrop-blur-sm"
      >
        <aside className="br-motion-drawer relative flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto overscroll-contain bg-gradient-sidebar p-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-white shadow-pop">
          <h2 id="mobile-nav-heading" className="sr-only">Navigation</h2>
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            aria-label="Close navigation"
            className="absolute right-3 top-[calc(.75rem+env(safe-area-inset-top))] flex h-11 w-11 items-center justify-center rounded-xl text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X aria-hidden className="h-5 w-5" />
          </button>
          {children}
        </aside>
      </dialog>
    </>
  );
}
