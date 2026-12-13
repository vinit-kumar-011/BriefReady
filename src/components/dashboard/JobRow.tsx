import Link from 'next/link';
import { ChevronRight, MessageSquareReply } from 'lucide-react';
import type { JobSummary } from '@/hooks/use-jobs';
import { cn } from '@/lib/dashboard/cn';
import { formatAbsolute, formatRelative, shortId } from '@/lib/dashboard/format';
import { jobHref } from '@/lib/dashboard/routes';
import { VerdictBadge } from './VerdictBadge';

function JobBadges({ job, className }: { job: JobSummary; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {job.pendingResponse && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-lavenderSoft px-2.5 py-1 text-xs font-semibold text-primary-dark ring-1 ring-inset ring-accent">
          <MessageSquareReply aria-hidden className="h-3.5 w-3.5" />
          Response to review
        </span>
      )}
      <VerdictBadge verdict={job.verdict} />
    </div>
  );
}

// All text is rendered as React text nodes, so titles are escaped.
export function JobRow({ job }: { job: JobSummary }) {
  return (
    <li>
      <Link
        href={`${jobHref(job.id)}?tab=${job.pendingResponse ? 'questions' : 'overview'}`}
        prefetch={false}
        className="br-motion-card group flex items-center gap-4 rounded-card border border-line bg-surface p-4 shadow-card transition hover:border-accent hover:shadow-pop focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
      >
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold text-ink" title={job.title}>
            {job.title}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
            <span>
              ID <span className="font-mono">{shortId(job.id)}</span>
            </span>
            <span>Scope revision {job.scopeRevision}</span>
            <span>
              Updated{' '}
              <time dateTime={job.updatedAt} title={formatAbsolute(job.updatedAt)}>
                {formatRelative(job.updatedAt)}
              </time>
            </span>
          </p>
          {/* Small screens: badges sit under the details so the title keeps its width. */}
          <JobBadges job={job} className="mt-3 sm:hidden" />
        </div>

        <JobBadges job={job} className="hidden shrink-0 sm:flex" />

        <ChevronRight
          aria-hidden
          className="h-5 w-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-primary"
        />
      </Link>
    </li>
  );
}
