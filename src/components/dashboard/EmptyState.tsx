import { FilePlus2, Plus, SearchX } from 'lucide-react';
import { AppButton } from '@/components/ui/app-button';

export function NoJobsState({ onCreate, disabled }: { onCreate: () => void; disabled?: boolean }) {
  return (
    <section className="flex flex-col items-center rounded-card border border-dashed border-accent bg-surface px-6 py-16 text-center shadow-card">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lavenderSoft text-primary-dark">
        <FilePlus2 aria-hidden className="h-7 w-7" />
      </span>
      <h2 className="mt-5 font-display text-3xl text-primary-dark">No jobs yet</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-muted">
        Create a job for a client request. BriefReady will help you find the hidden decisions in it
        before you start building.
      </p>
      <AppButton className="mt-6" icon={Plus} onClick={onCreate} disabled={disabled}>
        Create your first job
      </AppButton>
    </section>
  );
}

export function NoMatchesState({ onClear }: { onClear: () => void }) {
  return (
    <section className="flex flex-col items-center rounded-card border border-line bg-surface px-6 py-12 text-center shadow-card">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lavenderSoft text-primary-dark">
        <SearchX aria-hidden className="h-6 w-6" />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-ink">No jobs match</h2>
      <p className="mt-1 text-sm text-ink-muted">Try a different search or filter.</p>
      <AppButton className="mt-5" variant="secondary" onClick={onClear}>
        Clear search and filter
      </AppButton>
    </section>
  );
}
