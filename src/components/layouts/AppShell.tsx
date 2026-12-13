import type { ReactNode } from 'react';
import Link from 'next/link';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { displayFont, sansFont } from './fonts';
import { NavLinks } from './NavLinks';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import '@/styles/app-shell.css';

// A single responsive top bar replaces the desktop sidebar and mobile drawer.
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className={`br-shell min-h-screen bg-bg text-ink ${displayFont.variable} ${sansFont.variable}`}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-dark focus:shadow-pop"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 shadow-[0_1px_0_rgba(45,25,73,0.02)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-6 lg:flex-nowrap lg:gap-7 lg:px-8">
          <Link href="/dashboard" aria-label="BriefReady dashboard" className="shrink-0">
            <BrandLogo />
          </Link>

          <div className="order-3 min-w-0 basis-full lg:order-2 lg:basis-auto lg:flex-1">
            <NavLinks />
          </div>

          <div className="order-2 ml-auto flex shrink-0 items-center gap-2 lg:order-3">
            <ThemeToggle />
            <SignOutButton />
          </div>
        </div>
      </header>

      <main
        id="main"
        className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10"
      >
        {children}
      </main>
    </div>
  );
}
