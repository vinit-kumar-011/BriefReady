'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/dashboard/cn';
import { NAV_ITEMS } from './nav-items';

export function NavLinks() {
  const pathname = usePathname();
  const [hash, setHash] = useState('');

  useEffect(() => {
    const syncHash = () => setHash(window.location.hash);
    syncHash();
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('popstate', syncHash);
    return () => {
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('popstate', syncHash);
    };
  }, [pathname]);

  return (
    <nav
      aria-label="Primary"
      className="-mx-4 flex min-w-0 items-center gap-1 overflow-x-auto overscroll-x-contain px-4 pb-0.5 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0"
    >
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const [targetPath, targetHash = ''] = href.split('#');
        const onProjectRoute = pathname.startsWith('/jobs/');
        const active = onProjectRoute
          ? targetHash === '#projects'
          : pathname === targetPath && (targetHash ? hash === targetHash : !hash);

        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'br-motion-nav inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              active
                ? 'bg-lavenderSoft text-primary-dark shadow-sm'
                : 'text-ink-muted hover:bg-lavenderSoft/60 hover:text-ink',
            )}
          >
            <Icon aria-hidden className="size-4 shrink-0" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
