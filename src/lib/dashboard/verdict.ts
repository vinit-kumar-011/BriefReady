import type { ResultFor } from '@/lib/contracts/schemas';

export type Verdict = ResultFor<'listJobs'>[number]['verdict'];

// Presentation only. The verdict itself always comes from the backend.
// Descriptions restate the product definitions in the README ("The compiler verdict").
export const VERDICT_META: Record<
  Verdict,
  { label: string; description: string; badge: string }
> = {
  failed: {
    label: 'Failed',
    description: 'Material blockers remain or no verified deliverable exists.',
    badge: 'bg-verdict-failed/10 text-verdict-failed ring-verdict-failed/25',
  },
  warning: {
    label: 'Warning',
    description: 'Blocking checks pass; non-blocking uncertainty remains.',
    badge: 'bg-verdict-warning/10 text-verdict-warning ring-verdict-warning/25',
  },
  compiled: {
    label: 'Compiled',
    description: 'Configured checks pass; human review remains necessary.',
    badge: 'bg-verdict-compiled/10 text-verdict-compiled ring-verdict-compiled/25',
  },
};
