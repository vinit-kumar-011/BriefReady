'use client';

import { QuestionnaireError } from './QuestionnaireError';
import { QuestionnaireFooter } from './QuestionnaireFooter';
import { QuestionnaireHeader } from './QuestionnaireHeader';
import { QuestionnaireIntro } from './QuestionnaireIntro';
import { QuestionnaireLoading } from './QuestionnaireLoading';
import { QuestionnaireUnavailable } from './QuestionnaireUnavailable';

export type QuestionnaireView = 'loading' | 'unavailable' | 'error';

interface QuestionnairePageProps {
  /** Questionnaire token from the route. null while the route params are still resolving. */
  token: string | null;
  view?: QuestionnaireView;
  onRetry?: () => void;
  retrying?: boolean;
  /** Seconds left before Retry is allowed. 0 when free to retry. */
  retryIn?: number;
}

// Placeholder until data retrieval exists: reloading the page is the only retry available.
const reloadPage = () => window.location.reload();

function Decor() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <div className="absolute -right-24 -top-28 size-80 rounded-full bg-accent/40 blur-3xl" />
      <div className="absolute -left-28 top-72 size-72 rounded-full bg-lavenderSoft blur-3xl" />
      <div className="absolute -right-40 top-24 hidden h-72 w-[30rem] -rotate-12 rounded-[50%] border border-primary/15 md:block" />
    </div>
  );
}

export function QuestionnairePage({
  view = 'loading',
  onRetry = reloadPage,
  retrying = false,
  retryIn = 0,
}: QuestionnairePageProps) {
  return (
    <div className="relative isolate flex min-h-screen flex-col overflow-hidden">
      <Decor />
      <QuestionnaireHeader />

      <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-4 pb-12 pt-4 sm:px-6 sm:pt-8">
        {view === 'unavailable' ? (
          <QuestionnaireUnavailable />
        ) : (
          <>
            {/* Project fields stay unpopulated until real data arrives. */}
            <QuestionnaireIntro title={null} questionCount={null} loading={view === 'loading'} />
            <section aria-labelledby="questions-heading" className="mt-6">
              <h2 id="questions-heading" className="sr-only">
                Questions
              </h2>
              {view === 'loading' ? (
                <QuestionnaireLoading />
              ) : (
                <QuestionnaireError onRetry={onRetry} retrying={retrying} retryIn={retryIn} />
              )}
            </section>
          </>
        )}
      </main>

      <QuestionnaireFooter />
    </div>
  );
}
