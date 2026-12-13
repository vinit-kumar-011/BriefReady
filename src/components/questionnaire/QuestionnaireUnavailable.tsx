import { Ban } from 'lucide-react';

// Generic on purpose: covers invalid, inaccessible and revoked links without revealing which.
export function QuestionnaireUnavailable() {
  return (
    <section
      aria-labelledby="unavailable-heading"
      className="flex flex-col items-center rounded-card border border-line bg-surface px-6 py-14 text-center shadow-card sm:py-16"
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-verdict-warning/10 text-verdict-warning">
        <Ban aria-hidden className="h-7 w-7" />
      </span>
      <h1 id="unavailable-heading" className="mt-5 font-display text-3xl text-sidebar">
        This questionnaire is unavailable.
      </h1>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-muted">
        Please contact your freelancer for a valid questionnaire link.
      </p>
    </section>
  );
}
