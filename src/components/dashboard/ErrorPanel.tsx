import Link from 'next/link';
import { createElement } from 'react';
import { LockKeyhole, RefreshCw, ServerCrash, TriangleAlert, WifiOff } from 'lucide-react';
import { AppButton, buttonClasses } from '@/components/ui/app-button';
import type { DashboardError } from '@/lib/dashboard/errors';
import { LOGIN_PATH } from '@/lib/dashboard/routes';
import { cn } from '@/lib/dashboard/cn';

interface Props {
  error: DashboardError;
  onRetry: () => void;
  retrying: boolean;
  /** Seconds left before retry is allowed (429). 0 when free to retry. */
  retryIn: number;
  variant?: 'page' | 'banner';
  /** Shown in banner mode when an older list is still on screen. */
  staleNote?: string;
}

function iconFor(kind: DashboardError['kind']) {
  switch (kind) {
    case 'unauthorized':
      return LockKeyhole;
    case 'network':
      return WifiOff;
    case 'unavailable':
    case 'protocol':
      return ServerCrash;
    default:
      return TriangleAlert;
  }
}

export function ErrorPanel({ error, onRetry, retrying, retryIn, variant = 'page', staleNote }: Props) {
  const icon = iconFor(error.kind);
  const banner = variant === 'banner';
  const action =
    error.kind === 'unauthorized' ? (
      <Link href={LOGIN_PATH} className={buttonClasses('primary', banner ? 'sm' : 'md')}>
        Sign in
      </Link>
    ) : (
      <AppButton
        variant={banner ? 'secondary' : 'primary'}
        size={banner ? 'sm' : 'md'}
        icon={RefreshCw}
        loading={retrying}
        disabled={retryIn > 0}
        onClick={onRetry}
      >
        {retryIn > 0 ? `Try again in ${retryIn}s` : 'Try again'}
      </AppButton>
    );

  return (
    <section
      role="alert"
      className={cn(
        'border bg-surface shadow-card',
        banner
          ? 'flex flex-col gap-3 rounded-card border-verdict-warning/30 p-4 sm:flex-row sm:items-center'
          : 'flex flex-col items-center rounded-card border-line px-6 py-14 text-center',
      )}
    >
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-2xl',
          banner ? 'h-10 w-10 bg-verdict-warning/10 text-verdict-warning' : 'h-14 w-14 bg-lavenderSoft text-primary-dark',
        )}
      >
        {createElement(icon, { 'aria-hidden': true, className: banner ? 'h-5 w-5' : 'h-7 w-7' })}
      </span>
      <div className={cn('min-w-0', banner ? 'flex-1' : 'mt-5')}>
        <h2 className={banner ? 'text-sm font-semibold text-ink' : 'font-display text-3xl text-primary-dark'}>
          {error.title}
        </h2>
        <p className={cn('text-ink-muted', banner ? 'mt-0.5 text-sm' : 'mx-auto mt-2 max-w-md text-sm leading-relaxed')}>
          {error.message}
          {banner && staleNote ? ` ${staleNote}` : ''}
        </p>
      </div>
      <div className={banner ? 'shrink-0' : 'mt-6'}>{action}</div>
    </section>
  );
}
