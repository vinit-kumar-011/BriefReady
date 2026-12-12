import { RefreshCw, WifiOff } from 'lucide-react';
import { AppButton } from '@/components/ui/app-button';

interface QuestionnaireErrorProps {
  onRetry: () => void;
  retrying?: boolean;
  /** Seconds left before Retry is allowed. 0 when free to retry. */
  retryIn?: number;
}

// Connection problem only. It never claims the link itself is invalid.
export function QuestionnaireError({ onRetry, retrying = false, retryIn = 0 }: QuestionnaireErrorProps) {
  const waiting = retryIn > 0;

  return (
    <section
      role="alert"
      className="flex flex-col items-center rounded-card border border-verdict-warning/30 bg-surface px-6 py-10 text-center shadow-card"
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-verdict-warning/10 text-verdict-warning">
        <WifiOff aria-hidden className="h-7 w-7" />
      </span>
      <h2 className="mt-4 font-display text-2xl text-sidebar">We couldn&apos;t load your questionnaire</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-muted">
        We couldn&apos;t reach the server. Please check your connection and try again.
      </p>
      <div className="mt-6">
        <AppButton icon={RefreshCw} loading={retrying} disabled={waiting} onClick={onRetry}>
          {waiting ? `Retry in ${retryIn}s` : 'Retry'}
        </AppButton>
      </div>
    </section>
  );
}
