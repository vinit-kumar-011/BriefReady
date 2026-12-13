import Link from 'next/link';
import { Activity, ArrowRight, FolderOpen, MessageSquare, ShieldAlert } from 'lucide-react';
import type { ResultFor } from '@/lib/contracts/schemas';
import type { JobSummary } from '@/hooks/use-jobs';
import { formatRelative, shortId } from '@/lib/dashboard/format';
import { jobHref } from '@/lib/dashboard/routes';
import { VerdictBadge } from './VerdictBadge';

type JobDetail = ResultFor<'getJob'>;
export type DataPhase = 'loading' | 'unavailable' | 'ready';
const card = 'br-motion-enter rounded-card border border-line bg-surface p-5 shadow-card';
function Blank({ children }: {children: React.ReactNode}) {
  return <div className="rounded-xl border border-dashed border-line bg-bg/60 px-4 py-6 text-center text-sm text-ink-muted">{children}</div>;
}
export function FeaturedPanel({summary,detail,phase,detailPhase}: {summary:JobSummary|null; detail:JobDetail|null; phase:DataPhase; detailPhase:DataPhase}) {
  const blocker = detail?.compile.blockers[0];
  const linkedTest = detail?.state.tests.find(t=>t.id===blocker?.testId);
  const req = detail?.state.requirements.find(r=>r.id===(blocker?.requirementId ?? linkedTest?.requirementId));
  const evidence = req?.evidence[0];
  const source = detail?.state.sources.find(s=>s.id===evidence?.sourceId);
  const quote = evidence && source && source.text.slice(evidence.start,evidence.end)===evidence.quote ? evidence.quote : null;
  const next = detail?.compile.nextQuestions[0];
  return <section className={`${card} relative overflow-hidden bg-gradient-soft`} aria-label="Priority project">
    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary"><ShieldAlert className="h-4 w-4" /> Priority review</div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><h2 className="break-words font-display text-2xl text-primary-dark">{summary?.title ?? 'Priority project'}</h2><p className="mt-1 text-xs text-ink-muted">{summary ? `ID ${shortId(summary.id)} · Updated ${formatRelative(summary.updatedAt)}` : phase==='ready'?'No failed projects to prioritize.':phase==='loading'?'Loading project details…':'Project details not loaded.'}</p></div>
      {summary && <VerdictBadge verdict={summary.verdict} />}
    </div>
    <div className="mt-5 grid gap-3 sm:grid-cols-2">
      {[
        ['Primary blocker', blocker?.message ?? (detail ? 'No blocking diagnostic.' : '—')],
        ['Source evidence', quote ?? (detail ? 'No linked quotation available.' : '—')],
        ['Pending decisions', detail ? String(detail.compile.brief.pending.length) : '—'],
        ['Next action', next?.wording ?? (detail ? 'Review current scope in the workspace.' : '—')],
      ].map(([label,value])=><div key={label} className="min-w-0 rounded-xl border border-line bg-white/80 p-3"><p className="text-xs font-medium text-ink-muted">{label}</p><p className="mt-2 break-words text-sm text-ink line-clamp-3">{value}</p></div>)}
    </div>
    {summary && detailPhase !== 'ready' && <p className="mt-3 text-xs text-ink-muted">{detailPhase==='loading'?'Loading details…':'Details unavailable. Only the project summary is shown.'}</p>}
    {summary ? <Link href={`${jobHref(summary.id)}?tab=compile`} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">Continue review <ArrowRight className="h-4 w-4" /></Link> : <span className="mt-5 inline-flex items-center gap-2 text-sm text-ink-muted" aria-disabled="true">Continue review <ArrowRight className="h-4 w-4" /></span>}
  </section>;
}
export function ResponsesPanel({jobs,phase}: {jobs:readonly JobSummary[]|null; phase:DataPhase}) {
  const pending=jobs?.filter(j=>j.pendingResponse);
  return <section id="responses" className={card}>
    <div className="flex items-center gap-2"><MessageSquare className="h-5 w-5 text-primary" /><h2 className="font-display text-xl text-primary-dark">Incoming client responses</h2></div>
    <div className="mt-4 space-y-3">{pending?.length ? pending.map(j=><div key={j.id} className="rounded-xl border border-line bg-bg p-3"><p className="break-words text-sm font-semibold text-ink">{j.title}</p><p className="mt-1 text-xs text-ink-muted">Response awaiting review</p><Link href={`${jobHref(j.id)}?tab=questions`} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">Review response <ArrowRight className="h-4 w-4" /></Link></div>) : <Blank>{phase==='loading'?'Loading responses…':phase==='unavailable'?'Responses unavailable until project data loads.':"You're all caught up."}</Blank>}</div>
  </section>;
}
export function ActivityPanel({job,phase}: {job:JobDetail|null;phase:DataPhase}) {
  const events=job ? [...job.events].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)).slice(0,8) : null;
  return <section id="activity" className={card}>
    <div className="flex items-center gap-2"><Activity className="h-5 w-5 text-primary" /><h2 className="font-display text-xl text-primary-dark">Recent activity</h2></div>
    <p className="mt-1 text-xs text-ink-muted">{job?.title ?? 'Project activity'}</p>
    <div className="mt-4">{events?.length ? <ol className="space-y-4 border-l border-line pl-4">{events.map(e=><li key={e.id} className="relative"><span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-surface" /><p className="break-words text-sm font-medium text-ink">{e.summary}</p><time dateTime={e.createdAt} className="text-xs text-ink-muted">{formatRelative(e.createdAt)}</time></li>)}</ol>:<Blank>{phase==='loading'?'Loading activity…':phase==='unavailable'?'Activity unavailable until project details load.':job?'No activity recorded yet.':'Activity will appear after you create a project.'}</Blank>}</div>
  </section>;
}
export function EmptyGroup({label,phase}: {label:string;phase:DataPhase}) {
  return <div className="flex items-center gap-3 rounded-card border border-dashed border-line bg-surface p-4 text-sm text-ink-muted"><FolderOpen className="h-5 w-5 shrink-0 text-primary/60" /><span>{phase==='loading'?'Loading projects…':phase==='unavailable'?'No project data loaded.':`No ${label.toLowerCase()} projects.`}</span></div>;
}
