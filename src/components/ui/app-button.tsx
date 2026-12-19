import type { ButtonHTMLAttributes, ComponentType, ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/dashboard/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md';

const base =
  'br-motion-button inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:cursor-not-allowed disabled:opacity-60';

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-white shadow-sm hover:bg-primary-dark disabled:shadow-none',
  destructive: 'border border-status-error-border bg-status-error-surface text-status-error hover:brightness-95',
  secondary:
    'border border-interactive-border bg-surface text-primary-dark hover:bg-lavenderSoft/60',
  ghost: 'text-primary-dark hover:bg-lavenderSoft/60',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-5 text-sm',
};

// Exported so links (e.g. "Sign in") can look identical to buttons.
export function buttonClasses(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cn(base, variants[variant], sizes[size], className);
}

interface AppButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  children?: ReactNode;
}

export function AppButton({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: AppButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <LoaderCircle aria-hidden className="h-4 w-4 animate-spin" />
      ) : Icon ? (
        <Icon aria-hidden className="h-4 w-4" />
      ) : null}
      {children}
    </button>
  );
}
