'use client';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { LayoutDashboard, FileText, ScanSearch, MessageSquare, ScrollText, RefreshCw } from 'lucide-react';
import { useProject } from '@/hooks/useProject';
import { VerdictBadge } from '@/components/dashboard/VerdictBadge';
import { formatAbsolute, shortId } from '@/lib/dashboard/format';
import { LOGIN_PATH } from '@/lib/dashboard/routes';
import { ProjectOverview, card } from './ProjectOverview';
import { SourcesTab } from './SourcesTab';
import { CompilerTab } from './CompilerTab';
import { QuestionsTab } from './questions/QuestionsTab';

const DASH = '\u2014';
const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'sources', label: 'Sources', icon: FileText },
  { key: 'compile', label: 'Compile', icon: ScanSearch },
  { key: 'questions', label: 'Questions', icon: MessageSquare },
  { key: 'brief', label: 'Brief', icon: ScrollText },
];

export function ProjectWorkspace() {
  const { id } = useParams<{ id: string }>();
  const project = useProject(id);
  const { phase, job, message, retry, stale, loadedAt, busy, wait } = project;
  const tab = useSearchParams().get('tab');
  const active = TABS.find((t) => t.key === tab) ?? TABS[0];
  const base = `/jobs/${encodeURIComponent(id)}`;
  const back = <Link href="/dashboard#projects" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">Back to projects</Link>;
  const refresh = <button type="button" onClick={retry} disabled={busy || wait > 0} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary disabled:opacity-50"><RefreshCw aria-hidden className="h-4 w-4" />{wait > 0 ? `Refresh in ${wait}s` : 'Refresh'}</button>;

  if (phase === 'unauthorized' || phase === 'missing') return <div className={card}>
    <h1 className="font-display text-2xl text-primary-dark">{phase === 'missing' ? 'Project not found' : 'You cannot access this project'}</h1>
    <p className="my-2 text-sm text-ink-muted">{phase === 'missing' ? 'Check the link or choose a project from the dashboard.' : 'Sign in with the account that owns it.'}</p>
    {phase === 'unauthorized' && <Link href={LOGIN_PATH} className="mr-4 text-sm font-semibold text-primary underline">Sign in</Link>}{back}
  </div>;

  const waiting = job?.responses.some((r) => r.reviewState === 'submitted');
  return <div className="min-w-0 space-y-5">
    <nav aria-label="Breadcrumb" className="break-words text-sm text-ink-muted"><Link href="/dashboard">Dashboard</Link> / <Link href="/dashboard#projects">Projects</Link> / <span aria-current="page">{job?.title ?? DASH}</span></nav>
    {(message || stale) && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-800">
      <span>{message}{stale && ` Showing the last snapshot${loadedAt ? ` loaded ${formatAbsolute(loadedAt)}` : ''}. It may be out of date, and changes are disabled until a refresh succeeds.`}</span>{refresh}
    </div>}
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="break-words font-display text-3xl text-primary-dark sm:text-4xl">{job?.title ?? DASH}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
          <span>ID {job ? shortId(job.id) : DASH}</span>
          {job?.compiledAt ? <VerdictBadge verdict={job.compile.verdict} /> : <span>{job ? 'Not compiled yet' : `Verdict ${DASH}`}</span>}
          <span>Updated {job ? formatAbsolute(job.updatedAt) : DASH}</span>
          <span>Scope revision {job ? job.scopeRevision : DASH}</span>
          <span className={waiting ? 'font-semibold text-primary-dark' : ''}>{!job ? `Client response ${DASH}` : waiting ? 'Client response to review' : 'No response to review'}</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">{refresh}{back}
        {job && <Link href={`${base}?tab=${waiting ? 'questions' : job.state.sources.length ? 'compile' : 'sources'}`} className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark">{waiting ? 'Review response' : job.state.sources.length ? 'Review scope' : 'Add requirements'}</Link>}
      </div>
    </header>
    <nav aria-label="Workspace" className="flex overflow-x-auto border-b border-line">
      {TABS.map(({ key, label, icon: Icon }) => <Link key={key} href={`${base}?tab=${key}`} scroll={false} aria-current={key === active.key ? 'page' : undefined} className={`flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition-colors ${key === active.key ? 'border-primary text-primary-dark' : 'border-transparent text-ink-muted hover:text-primary'}`}><Icon aria-hidden className="h-4 w-4" />{label}</Link>)}
    </nav>
    {/* Sources and Questions stay mounted so pending input and the one-time share link survive tab switches. */}
    <div hidden={active.key !== 'sources'}><SourcesTab key={id} project={project} base={base} /></div>
    <div hidden={active.key !== 'questions'}><QuestionsTab key={id} project={project} base={base} /></div>
    {active.key === 'compile' ? <CompilerTab key={id} project={project} base={base} />
      : active.key === 'overview' ? <ProjectOverview job={job} loading={phase === 'loading'} base={base} />
      : active.key === 'brief' ? <section className={`${card} py-12 text-center`}><ScrollText aria-hidden className="mx-auto h-8 w-8 text-primary" /><h2 className="mt-3 font-display text-2xl text-primary-dark">Brief</h2><p className="mt-2 text-sm text-ink-muted">The compiled project brief will be shown here.</p><p className="mt-4 text-sm font-semibold text-ink">Not available yet. This arrives in a later stage.</p></section>
      : null}
  </div>;
}