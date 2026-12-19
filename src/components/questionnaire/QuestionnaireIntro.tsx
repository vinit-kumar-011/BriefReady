import { FileText, ListChecks } from 'lucide-react';
import { cn } from '@/lib/dashboard/cn';

interface QuestionnaireIntroProps {
  /** Project display title from the API. null until it has been fetched. */
  title: string | null;
  /** Number of published questions. null until it has been fetched. */
  questionCount: number | null;
  /** Pulse the empty fields while data is being fetched. */
  loading: boolean;
}

function Placeholder({ loading, className }: { loading: boolean; className: string }) {
  return (
    <span
      aria-hidden
      className={cn('block rounded-md bg-lavenderSoft', loading && 'animate-pulse', className)}
    />
  );
}

const iconBox =
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lavenderSoft text-primary-dark';
const label = 'text-xs font-semibold uppercase tracking-wide text-ink-muted';

export function QuestionnaireIntro({ title, questionCount, loading }: QuestionnaireIntroProps) {
  const pending = loading ? 'Loading' : 'Not available';
  const countLabel =
    questionCount === null ? null : `${questionCount} ${questionCount === 1 ? 'question' : 'questions'}`;

  return (
    <section aria-labelledby="intro-heading" className="br-motion-enter">
      <h1
        id="intro-heading"
        className="font-display text-4xl leading-[1.1] text-sidebar sm:text-5xl"
      >
        A few questions about your project
      </h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-muted">
        Your answers will help clarify the project requirements before the next brief is prepared. Your freelancer will review your responses; sending them does not automatically approve or finalize scope.
      </p>

      <div className="mt-8 rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
        <dl className="grid gap-5 sm:grid-cols-[1fr_auto] sm:gap-10">
          <div className="flex min-w-0 items-start gap-3">
            <span className={iconBox}>
              <FileText aria-hidden className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <dt className={label}>Project</dt>
              <dd className="mt-1.5">
                {title === null ? (
                  <>
                    <Placeholder loading={loading} className="h-6 w-48 max-w-full" />
                    <span className="sr-only">{pending} project title</span>
                  </>
                ) : (
                  <span className="block break-words font-display text-xl text-primary-dark">
                    {title}
                  </span>
                )}
              </dd>
            </div>
          </div>

          <div className="flex min-w-0 items-start gap-3">
            <span className={iconBox}>
              <ListChecks aria-hidden className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <dt className={label}>Questions</dt>
              <dd className="mt-1.5">
                {countLabel === null ? (
                  <>
                    <Placeholder loading={loading} className="h-6 w-24" />
                    <span className="sr-only">{pending} number of questions</span>
                  </>
                ) : (
                  <span className="block text-base font-semibold text-ink">{countLabel}</span>
                )}
              </dd>
            </div>
          </div>
        </dl>

        <p className="mt-5 border-t border-line pt-4 text-sm leading-relaxed text-ink-muted">
          Your answers help your freelancer confirm the details of your project. Your freelancer
          will review them before anything is finalized.
        </p>
      </div>
    </section>
  );
}
