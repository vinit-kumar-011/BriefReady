import { Send } from 'lucide-react';
import { AppButton } from '@/components/ui/app-button';

function Bar({ className }: { className: string }) {
  return <span aria-hidden className={`block animate-pulse rounded-md bg-lavenderSoft ${className}`} />;
}

// Neutral placeholders only. No question wording or options are ever invented here.
export function QuestionnaireLoading() {
  return (
    <div>
      <p role="status" aria-live="polite" className="mb-4 text-sm font-medium text-ink-muted">
        Fetching your questionnaire…
      </p>

      <ul aria-hidden className="space-y-4">
        {[0, 1].map((i) => (
          <li key={i} className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
            <div className="flex items-start gap-3">
              <Bar className="h-7 w-7 shrink-0 rounded-full" />
              <Bar className="mt-1 h-5 w-3/4" />
            </div>
            <div className="mt-5 space-y-3">
              <Bar className="h-12 w-full rounded-xl" />
              <Bar className="h-12 w-full rounded-xl" />
              <Bar className="h-12 w-full rounded-xl" />
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        <AppButton icon={Send} disabled className="w-full sm:w-auto">
          Submit Answers
        </AppButton>
      </div>
    </div>
  );
}
