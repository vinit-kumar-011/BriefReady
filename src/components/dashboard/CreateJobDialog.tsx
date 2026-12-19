'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, X } from 'lucide-react';
import { AppButton, buttonClasses } from '@/components/ui/app-button';
import { useCountdown } from '@/hooks/use-countdown';
import { request } from '@/lib/api-client';
import { LIMITS } from '@/lib/contracts/protocol';
import { classifyError, type DashboardError } from '@/lib/dashboard/errors';
import { LOGIN_PATH, jobHref } from '@/lib/dashboard/routes';

interface Props {
  open: boolean;
  onClose: () => void;
}

// Creates a job with a title only (createJob), then opens it. Source text is added later,
// inside the job, so nothing here triggers an AI call.
export function CreateJobDialog({ open, onClose }: Props) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DashboardError | null>(null);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const retryIn = useCountdown(retryAt);

  // Keep the native <dialog> in step with `open` (gives focus trapping and Esc for free).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      inputRef.current?.focus();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleClosed() {
    setTitle('');
    setError(null);
    setBusy(false);
    setRetryAt(null);
    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || retryIn > 0) return;
    const trimmed = title.trim();
    if (!trimmed) {
      setError({
        kind: 'validation',
        title: 'Title required',
        message: 'Give the job a title so you can find it later.',
      });
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const job = await request('createJob', {}, { title: trimmed });
      // Stay busy while navigating so the form cannot be submitted twice.
      router.push(jobHref(job.id));
    } catch (err) {
      const next = classifyError(err);
      setError(next);
      setBusy(false);
      if (next.retryAfterSeconds) setRetryAt(Date.now() + next.retryAfterSeconds * 1000);
    }
  }

  const titleFieldErrors = error?.fieldErrors?.title;
  const invalid = error?.kind === 'validation';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="create-job-heading"
      onClose={handleClosed}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClick={(event) => {
        // A click on the backdrop targets the <dialog> element itself.
        if (event.target === event.currentTarget && !busy) onClose();
      }}
      className="br-motion-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-card border border-line bg-surface p-0 text-ink shadow-pop backdrop:bg-sidebar/60 backdrop:backdrop-blur-sm"
    >
      <form onSubmit={handleSubmit} noValidate className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="create-job-heading" className="font-display text-3xl text-primary-dark">
              New job
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Name the job first. You will add the client request inside it.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-muted hover:bg-lavenderSoft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
          >
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5">
          <label htmlFor="job-title" className="block text-sm font-semibold text-ink">
            Job title
          </label>
          <input
            ref={inputRef}
            id="job-title"
            name="title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={LIMITS.title}
            autoComplete="off"
            placeholder="e.g. Salon booking website"
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? 'job-title-error job-title-count' : 'job-title-count'}
            className="mt-2 h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <p id="job-title-count" className="mt-1.5 text-right text-xs text-ink-muted">
            {title.length} / {LIMITS.title}
          </p>
        </div>

        {error && (
          <div
            id="job-title-error"
            role="alert"
            className="mt-3 rounded-xl border border-verdict-failed/25 bg-verdict-failed/5 p-3 text-sm"
          >
            <p className="font-semibold text-verdict-failed">{error.title}</p>
            <p className="mt-0.5 text-ink-muted">{error.message}</p>
            {titleFieldErrors && titleFieldErrors.length > 0 && (
              <ul className="mt-1.5 list-disc pl-5 text-ink-muted">
                {titleFieldErrors.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            )}
            {error.kind === 'unauthorized' && (
              <Link href={LOGIN_PATH} className={buttonClasses('secondary', 'sm', 'mt-3')}>
                Sign in
              </Link>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <AppButton variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </AppButton>
          <AppButton
            type="submit"
            icon={Plus}
            loading={busy}
            disabled={error?.kind === 'unauthorized' || retryIn > 0}
          >
            {busy ? 'Creating\u2026' : retryIn > 0 ? `Try again in ${retryIn}s` : 'Create job'}
          </AppButton>
        </div>
      </form>
    </dialog>
  );
}
