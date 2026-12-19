import type { ResultFor } from '@/lib/contracts/schemas';

export type Verdict = ResultFor<'listJobs'>[number]['verdict'];

// Presentation only. The verdict itself always comes from the backend.
// Descriptions restate the product definitions in the README ("The compiler verdict").
export const VERDICT_META: Record<
  Verdict,
  { label: string; description: string; badge: string }
> = {
  failed: {
    label: 'Scope needs attention',
    description: 'The compiler reported blocking issues in the current scope; review those issues and their existing resolution actions.',
    badge: 'bg-verdict-failed/10 text-verdict-failed ring-verdict-failed/25',
  },
  warning: {
    label: 'Review recommended',
    description: 'Blocking checks pass; the compiler reports non-blocking uncertainty that still deserves review.',
    badge: 'bg-verdict-warning/10 text-verdict-warning ring-verdict-warning/25',
  },
  compiled: {
    label: 'Scope checks passed',
    description: 'Current configured checks passed. Human review remains important; this is not a guarantee that every requirement was found.',
    badge: 'bg-verdict-compiled/10 text-verdict-compiled ring-verdict-compiled/25',
  },
};
