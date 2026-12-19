import { CircleCheck, CircleX, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/dashboard/cn';
import { VERDICT_META, type Verdict } from '@/lib/dashboard/verdict';

const ICONS = { failed: CircleX, warning: TriangleAlert, compiled: CircleCheck } as const;

// Label + icon + colour, so the verdict never relies on colour alone.
export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  const meta = VERDICT_META[verdict];
  const Icon = ICONS[verdict];
  return (
    <span
      title={meta.description}
      aria-label={`${meta.label}. ${meta.description}`}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset',
        meta.badge,
      )}
    >
      <Icon aria-hidden className="h-3.5 w-3.5" />
      {meta.label}
    </span>
  );
}
