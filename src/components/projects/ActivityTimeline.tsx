'use client';
import { useState } from 'react';
import { FilePlus2, FileText, MessageSquare, RefreshCw, ScanSearch, Send, Undo2, CheckCheck, Ban, PencilLine } from 'lucide-react';
import type { Job } from '@/lib/contracts/schemas';
import { formatAbsolute } from '@/lib/dashboard/format';

const EVENTS = {
  job_created: ['Project created', FilePlus2], source_added: ['Source added', FileText],
  analysis_applied: ['Analysis applied', ScanSearch], scope_updated: ['Scope updated', RefreshCw],
  document_updated: ['Document updated', PencilLine], questionnaire_published: ['Questions published', Send],
  questionnaire_revoked: ['Questions revoked', Ban], response_submitted: ['Response submitted', MessageSquare],
  response_accepted: ['Response accepted', CheckCheck], response_reopened: ['Response reopened', Undo2],
} as const;
const ACTORS = { owner: 'Owner', link_respondent: 'Link respondent', system: 'System' } as const;

export function ActivityTimeline({ job, loading }: { job: Job | null; loading: boolean }) {
  const [all, setAll] = useState(false);
  const events = job ? [...job.events].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)) : [];
  if (!events.length) return <p className="text-sm text-ink-muted">{job ? 'No activity recorded yet.' : loading ? 'Loading activity…' : 'Activity unavailable.'}</p>;
  return <>
    <ol className={`space-y-4 ${all ? 'max-h-96 overflow-y-auto pr-2' : ''}`}>
      {(all ? events : events.slice(0, 4)).map((e) => {
        const [label, Icon] = EVENTS[e.type];
        return <li key={e.id} className="flex gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lavenderSoft text-primary-dark"><Icon aria-hidden className="h-4 w-4" /></span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{label}</p>
            <p className="break-words text-sm text-ink-muted">{e.summary}</p>
            <p className="text-xs text-ink-muted"><time dateTime={e.createdAt}>{formatAbsolute(e.createdAt)}</time>, {ACTORS[e.actorKind]}, scope revision {e.scopeRevision}</p>
          </div>
        </li>;
      })}
    </ol>
    {events.length > 4 && <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="mt-4 min-h-11 text-sm font-semibold text-primary hover:underline">{all ? 'Show recent only' : `View all ${events.length} events`}</button>}
  </>;
}