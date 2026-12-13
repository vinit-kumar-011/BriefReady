import type { ReactNode } from 'react';
import { FileCheck2 } from 'lucide-react';
import { CONTRACT_VERSION } from '@/lib/contracts/protocol';
import { cn } from '@/lib/dashboard/cn';
import { displayFont, sansFont } from './fonts';
import { MobileNav } from './MobileNav';
import { NavLinks } from './NavLinks';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import '@/styles/app-shell.css';

function SidebarBody() {
  return (
    <>
      <div className="mb-8 flex items-center gap-3 px-1">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-white shadow-pop">
          <FileCheck2 aria-hidden className="h-5 w-5" />
        </span>
        <span className="font-display text-2xl leading-none text-white">BriefReady</span>
      </div>
      <NavLinks />
      <div className="mt-auto border-t border-white/10 pt-4 text-xs leading-relaxed text-white/60">
        <p>Debug your requirements. Before you build.</p>
        <p className="mt-2 text-white/40">Contract v{CONTRACT_VERSION}</p>
        <ThemeToggle sidebar />
        <SignOutButton />
      </div>
    </>
  );
}

// Freelancer workspace frame: fixed sidebar on desktop, top bar + drawer on mobile.
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className={cn('br-shell min-h-screen bg-bg text-ink', displayFont.variable, sansFont.variable)}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-dark focus:shadow-pop"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-gradient-sidebar p-5 text-white lg:flex">
        <SidebarBody />
      </aside>

      <MobileNav>
        <SidebarBody />
      </MobileNav>

      <div className="lg:pl-64">
        <main id="main" className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
