import { FolderKanban, AlertCircle, MessageSquare, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/dashboard/cn';
import type { JobCounts, JobFilter } from '@/lib/dashboard/filters';

const CARDS = [
  { key: 'all', label: 'Total projects', hint: 'All your projects', icon: FolderKanban, tone: 'text-primary bg-lavenderSoft' },
  { key: 'failed', label: 'Needs attention', hint: 'Blocking issues reported', icon: AlertCircle, tone: 'text-verdict-failed bg-verdict-failed/10' },
  { key: 'review', label: 'Client responses', hint: 'Awaiting your review', icon: MessageSquare, tone: 'text-primary bg-lavenderSoft' },
  { key: 'compiled', label: 'Compiled', hint: 'Configured checks passed', icon: CheckCircle2, tone: 'text-verdict-compiled bg-verdict-compiled/10' },
] as const;

export function StatFilterCards({ counts, active, onChange, loading = false }: {
  counts: JobCounts | null; active: JobFilter; onChange: (filter: JobFilter) => void; loading?: boolean;
}) {
  return <div role="group" aria-label="Filter projects" className="br-motion-stagger grid grid-cols-2 gap-3 xl:grid-cols-4">
    {CARDS.map(({key, label, hint, icon: Icon, tone}) => <button key={key} type="button" aria-pressed={active === key}
      onClick={() => onChange(key)} className={cn('br-motion-card min-w-0 rounded-card border bg-surface p-4 text-left shadow-card transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary', active === key ? 'border-primary/50' : 'border-line hover:border-accent')}>
      <span className={cn('inline-flex h-9 w-9 items-center justify-center rounded-xl', tone)}><Icon aria-hidden className="h-5 w-5" /></span>
      <span className="mt-3 block font-display text-4xl text-primary-dark" aria-label={counts === null ? (loading ? 'Loading' : 'Unavailable') : undefined}>{counts === null ? '\u2014' : counts[key]}</span>
      <span className="mt-1 block text-sm font-semibold text-ink">{label}</span>
      <span className="mt-1 block text-xs text-ink-muted">{hint}</span>
    </button>)}
  </div>;
}
