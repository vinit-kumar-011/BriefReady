'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Job } from '@/lib/contracts/schemas';
import { VerdictBadge } from '@/components/dashboard/VerdictBadge';
import { formatAbsolute } from '@/lib/dashboard/format';
import { card } from './ProjectOverview';
import type { Project } from '@/hooks/useProject';
import { ScopeDialog, type Action } from './ScopeDialog';

type Span = { sourceId: string; quote: string; start: number; end: number; mode?: string };
const words = (s: string) => s.replace(/[._]/g, ' ');
const Panel = ({ title, empty, children }: { title: string; empty: string; children?: ReactNode[] }) => <section className={card}>
  <h2 className="mb-3 font-display text-xl text-primary-dark">{title}</h2>
  {children?.length ? <ul className="space-y-3">{children}</ul> : <p className="text-sm text-ink-muted">{empty}</p>}
</section>;

function Evidence({ job, span }: { job: Job | null; span: Span | null }) {
  const mark = useRef<HTMLElement>(null);
  useEffect(() => { mark.current?.scrollIntoView({ block: 'nearest' }); }, [span]);
  const source = job?.state.sources.find((s) => s.id === (span?.sourceId ?? job.state.sources[0]?.id));
  const valid = !!(span && source && source.text.slice(span.start, span.end) === span.quote);
  return <aside className={`${card} min-w-0 lg:sticky lg:top-4`}>
    <h2 className="font-display text-xl text-primary-dark">Source evidence</h2>
    {span?.mode && <p className="text-xs text-ink-muted">Match mode: {span.mode}</p>}
    {span && !valid && <p role="alert" className="mt-2 text-sm text-status-error">This quotation does not match the saved text at its stated position.</p>}
    {source ? <pre className="mt-3 max-h-[40vh] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-bg p-4 font-sans text-sm text-ink lg:max-h-[70vh]">
      {valid && span ? <>{source.text.slice(0, span.start)}<mark ref={mark} className="rounded bg-accent">{span.quote}</mark>{source.text.slice(span.end)}</> : source.text}
    </pre> : <p className="mt-3 text-sm text-ink-muted">{job ? 'No source saved yet.' : '—'}</p>}
  </aside>;
}

export function CompilerTab({ project, base }: { project: Project; base: string }) {
  const { job, canWrite } = project;
  const [action, setAction] = useState<Action | null>(null);
  const [filter, setFilter] = useState('all');
  const [span, setSpan] = useState<Span | null>(null);
  const [focus, setFocus] = useState('');
  const result = job?.compiledAt ? job.compile : null;
  const tests = [...(job?.state.tests ?? [])].sort((a, b) => Number(b.active) - Number(a.active));
  const effective = (id: string, fallback: string) => job?.effectiveTestStates[id] ?? fallback;
  const missing = tests.filter((t) => t.active && ['unresolved', 'submitted'].includes(effective(t.id, t.state)));
  const requirements = job?.state.requirements.filter((r) => filter === 'all' || r.status === filter) ?? [];
  const jump = (id: string) => { setFilter('all'); setFocus(id); requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'center' })); };
  const ring = (id: string) => `rounded-xl border p-3 ${focus === id ? 'border-primary ring-2 ring-primary' : 'border-line'}`;
  const none = (text: string) => (job ? text : 'Unavailable.');
  const testItem = (t: (typeof tests)[number], anchor: boolean) => <li key={t.id} id={anchor ? t.id : undefined} className={ring(t.id)}>
    <p className="text-sm font-semibold text-ink">{job?.compile.manualQuestions.find((q) => q.testIds.includes(t.id))?.wording ?? t.question}</p>
    <p className="text-xs capitalize text-ink-muted">{words(effective(t.id, t.state))}, {t.blocking ? 'blocking' : 'non-blocking'}, {t.active ? 'active' : 'inactive'}, owner {t.owner}, priority {t.priority}</p>
    {t.decision && <p className="mt-1 break-words text-sm text-ink">Decision: {t.decision.text} (source saved {formatAbsolute(job?.state.sources.find((s) => s.id === t.decision?.sourceId)?.createdAt ?? t.decision.decidedAt)})</p>}
    {t.active && t.state !== 'not_applicable' && <button type="button" disabled={!canWrite} onClick={() => setAction({ type: t.state === 'resolved' ? 'reopen' : 'resolve', id: t.id })} className="min-h-11 text-sm font-semibold text-primary underline">{t.state === 'resolved' ? 'Reopen' : 'Resolve'}</button>}
  </li>;

  return <div className="space-y-5">
    <section className={`${card} bg-gradient-soft`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-primary-dark">Scope readiness gate</h2>
        {result ? <VerdictBadge verdict={result.verdict} /> : <span className="text-sm font-semibold text-ink">{job ? job.state.sources.some((source) => source.speaker === 'client') ? 'Ready for scope analysis' : 'Nothing to analyze yet' : '—'}</span>}
      </div>
      <p className="mt-2 text-sm text-ink">Blockers: {result?.blockers.length ?? '—'}. Warnings: {result?.warnings.length ?? '—'}. Unreviewed requirements: {job?.state.requirements.filter((r) => !r.reviewed).length ?? '—'}. Computed: {job?.compiledAt ? formatAbsolute(job.compiledAt) : '—'}.</p>
      {!result && <p className="mt-2 text-sm text-ink-muted">{job ? job.state.sources.length ? 'Analyze a client-attributed source to create the first scope result.' : 'Add source material before analyzing requirements.' : 'Project information is unavailable.'}</p>}
      <p className="text-xs text-ink-muted">Compiled means the configured checks passed, not that every requirement has been found.</p>
      <Link href={`${base}?tab=brief`} className="text-sm font-semibold text-primary underline">Open draft brief</Link>
      <button type="button" disabled={!canWrite} onClick={() => setAction({ type: 'propose' })} className="ml-4 min-h-11 text-sm font-semibold text-primary underline disabled:opacity-50">Propose requirement</button>
    </section>
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Evidence job={job} span={span} />
      <div className="min-w-0 space-y-5">
        <Panel title="Diagnostics" empty={none(result ? 'No blockers or warnings.' : 'Diagnostics appear after analysis.')}>
          {result ? [...result.blockers, ...result.warnings].map((d, i) => {
            const requirement = d.requirementId ? job?.state.requirements.find((r) => r.id === d.requirementId) : undefined;
            const test = d.testId ? job?.state.tests.find((t) => t.id === d.testId) : undefined;
            const sourceId = requirement?.evidence[0]?.sourceId;
            return <li key={d.id} className="rounded-xl border border-line p-3 text-sm text-ink">
              <strong className={i < result.blockers.length ? 'text-status-error' : 'text-status-warning'}>{i < result.blockers.length ? 'Blocking issue' : 'Non-blocking warning'}: </strong>{d.message}
              {requirement && <p className="mt-1 text-xs text-ink-muted">Affected requirement: {requirement.title}</p>}
              {test && <p className="mt-1 text-xs text-ink-muted">Decision owner: {test.owner === 'freelancer' ? 'You (freelancer)' : test.owner === 'client' ? 'Client' : 'Client or you'}.</p>}
              {(d.testId || d.requirementId) && <button type="button" onClick={() => jump((d.testId ?? d.requirementId)!)} className="mt-1 min-h-11 font-semibold text-primary underline">Review affected item</button>}
              {sourceId && <Link href={`${base}?tab=sources&focus=${encodeURIComponent(sourceId)}`} className="ml-3 inline-flex min-h-11 items-center font-semibold text-primary underline">Open source evidence</Link>}
              {d.testId && <Link href={`${base}?tab=questions`} className="ml-3 inline-flex min-h-11 items-center font-semibold text-primary underline">Clarification options</Link>}
            </li>;
          }) : []}
        </Panel>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter requirements">
          {[['all', 'All requirements'], ['confirmed', 'Confirmed'], ['unclear', 'Unclear'], ['missing', 'Missing decisions']].map(([key, label]) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={`min-h-11 rounded-full border px-4 text-sm ${filter === key ? 'border-primary bg-lavenderSoft text-primary-dark' : 'border-line bg-surface text-ink-muted'}`}>{label}</button>)}
        </div>
        {filter === 'missing' ? <Panel title="Missing decisions" empty={none('No active unresolved tests.')}>{missing.map((t) => testItem(t, false))}</Panel> :
          <Panel title="Requirement ledger" empty={none('No requirements to show.')}>
            {requirements.map((r) => <li key={r.id} id={r.id} className={ring(r.id)}>
              <h3 className="font-semibold text-ink">{r.title}</h3>
              <p className="break-words text-sm text-ink-muted">{r.description}</p>
              <p className="mt-1 text-xs capitalize text-primary-dark">{[r.category, r.status, r.reviewed ? 'reviewed' : 'needs review', r.disposition, r.featureKey, r.conflict && 'conflict', r.evidenceAmbiguous && 'ambiguous evidence', ...r.vagueTerms.map((v) => `vague: ${v}`), ...r.boundaryFlags.map(words)].filter(Boolean).join(', ')}</p>
              <div className="flex flex-wrap gap-3">
                {(r.evidence.length ? r.evidence : r.evidenceCandidates).map((e, i, all) => <button key={`${e.sourceId}:${e.start}`} type="button" onClick={() => { setSpan(e); setFocus(r.id); }} className="min-h-11 text-sm font-semibold text-primary underline">{r.evidence.length ? 'View evidence' : 'View candidate'}{all.length > 1 ? ` ${i + 1}` : ''}</button>)}
                <button type="button" disabled={!canWrite} onClick={() => setAction({ type: 'review', id: r.id })} className="min-h-11 text-sm font-semibold text-primary underline">{r.reviewed ? 'Amend requirement' : 'Review requirement'}</button>
                {!r.evidence.length && !r.evidenceCandidates.length && <span className="text-xs text-ink-muted">No evidence linked.</span>}
              </div>
            </li>)}
          </Panel>}
        <Panel title="Requirement unit tests" empty={none('No tests yet.')}>{tests.filter((t) => t.active).map((t) => testItem(t, filter !== 'missing'))}</Panel>
        {tests.some((t) => !t.active) && <details><summary className="cursor-pointer text-sm font-semibold text-primary">Inactive tests</summary><ul className="mt-2 space-y-3">{tests.filter((t) => !t.active).map((t) => testItem(t, true))}</ul></details>}
        <Panel title="Boundary tests" empty={none('No active boundary tests.')}>{tests.filter((t) => t.active && t.key.startsWith('boundary.')).map((t) => <li key={t.id} className="text-sm text-ink">{t.question}<button type="button" onClick={() => jump(t.id)} className="ml-2 font-semibold text-primary underline">Show</button></li>)}</Panel>
        <Panel title="Scope boundary checks" empty={none('No boundary flags reported.')}>
          {job?.state.requirements.flatMap((r) => r.boundaryFlags.map((flag) => <li key={`${r.id}:${flag}`} className="text-sm text-ink"><span className="capitalize">{words(flag)}</span>: {r.title}<button type="button" onClick={() => jump(r.id)} className="ml-2 font-semibold text-primary underline">Show</button></li>))}
        </Panel>
        <Panel title="Assumption firewall: not included unless agreed" empty={none('No unsupported items reported.')}>
          {job?.state.unsupported.map((u) => <li key={u.id} className="rounded-xl border border-dashed border-primary p-3"><p className="break-words text-sm text-ink">{u.description}</p><p className="break-words text-xs text-ink-muted">{u.reason}</p><button type="button" disabled={!canWrite} onClick={() => setAction({ type: 'propose', about: u.description })} className="min-h-11 text-sm font-semibold text-primary underline">Review as requirement</button></li>)}
        </Panel>
      </div>
    </div>
    {action && <ScopeDialog key={JSON.stringify(action)} project={project} action={action} base={base} onClose={() => setAction(null)} />}
  </div>;
}