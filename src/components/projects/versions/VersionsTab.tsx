'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ApiError, request } from '@/lib/api-client';
import { BaselineSummary, CreateBaseline, type BaselineComparison, type RequirementView } from '@/lib/contracts/schemas';
import { included } from '@/lib/contracts/templates';
import { baselineConditionKey, baselineLimitReached, baselinePreparationIsCurrent, comparisonCounts, comparisonIsFresh, createBaselineRequest, getBaselineEligibility, type BaselinePreparation } from './model';
import type { Project } from '@/hooks/useProject';
import { card } from '../ProjectOverview';
import { button } from '../SourcesTab';
import { VerdictBadge } from '@/components/dashboard/VerdictBadge';
import { formatAbsolute } from '@/lib/dashboard/format';
import { LOGIN_PATH } from '@/lib/dashboard/routes';
import { presentBaselineCreateError, presentBaselineReadError, reconcileBaselineHistory } from '@/lib/dashboard/baseline-errors';
import { useCountdown } from '@/hooks/use-countdown';

const field = 'br-field mt-1 focus:outline-none focus:ring-2 focus:ring-focus-ring';
const TEST_FLAGS: Record<string, string> = {
  activated: 'Newly applicable', deactivated: 'No longer applicable', resolved: 'Decision resolved', reopened: 'Requires reassessment',
  decision_changed: 'Decision value changed', blocking_changed: 'Blocking status changed', owner_changed: 'Responsible party changed',
  dependency_changed: 'Relevant dependencies changed', question_changed: 'Clarification question changed',
};
type LoadPhase = 'idle' | 'loading' | 'refreshing' | 'loaded' | 'error';
function RequirementCard({ value, label, tone = 'neutral' }: { value: RequirementView | null; label: string; tone?: 'added'|'modified'|'removed'|'neutral' }) {
  const color = tone === 'added' ? 'border-status-success-border bg-status-success-surface' : tone === 'modified' ? 'border-status-warning-border bg-status-warning-surface' : tone === 'removed' ? 'border-status-error-border bg-status-error-surface' : 'border-line bg-surface';
  return <div className={`min-w-0 rounded-xl border p-3 ${color}`}>
    <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
    {value ? <><h4 className="mt-1 break-words font-semibold text-ink">{value.title}</h4><p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink">{value.description}</p><details className="mt-2 text-xs text-ink-muted"><summary className="min-h-11 cursor-pointer font-semibold text-primary">Requirement details</summary><p className="mt-1">{value.category}{value.featureKey ? ` · ${value.featureKey}` : ''} · {value.disposition} · {value.status}{value.conflict ? ' · conflict' : ''}{value.boundaryFlags.length ? ` · ${value.boundaryFlags.join(', ')}` : ''}</p></details></> : <p className="mt-1 text-sm text-ink-muted">Not present</p>}
  </div>;
}

export function VersionsTab({ project, base, active }: { project: Project; base: string; active: boolean }) {
  const { job, phase, stale } = project;
  const [baselines, setBaselines] = useState<BaselineSummary[]>([]);
  const [listPhase, setListPhase] = useState<LoadPhase>('idle');
  const [listError, setListError] = useState('');
  const [listRecovery, setListRecovery] = useState<'retry'|'sign-in'|'refresh-project'|'refresh-history'>('retry');
  const [listRetryAt, setListRetryAt] = useState<number|null>(null);
  const listRetryIn = useCountdown(listRetryAt);
  const [selectedId, setSelectedId] = useState('');
  const [comparison, setComparison] = useState<BaselineComparison | null>(null);
  const [compareError, setCompareError] = useState('');
  const [compareRecovery, setCompareRecovery] = useState<'retry'|'sign-in'|'refresh-project'|'refresh-history'>('retry');
  const [compareRetryAt, setCompareRetryAt] = useState<number|null>(null);
  const compareRetryIn = useCountdown(compareRetryAt);
  const [compareRequest, setCompareRequest] = useState<{job:string;baseline:string;scope:number;doc:number}|null>(null);
  const [filter, setFilter] = useState<'all'|'added'|'modified'|'removed'>('all');
  const [prepared, setPrepared] = useState<BaselinePreparation | null>(null);
  const [creating, setCreating] = useState(false);
  const [createMessage, setCreateMessage] = useState('');
  const [createNeedsSignIn, setCreateNeedsSignIn] = useState(false);
  const [confirmedCreation, setConfirmedCreation] = useState<BaselineSummary|null>(null);
  const [ambiguousOutcome, setAmbiguousOutcome] = useState(false);
  const [ambiguousRecoveryReady, setAmbiguousRecoveryReady] = useState(false);
  const [explicitRetry, setExplicitRetry] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const mounted = useRef(false);
  const wasActive = useRef(false);
  const listGeneration = useRef(0);
  const compareGeneration = useRef(0);
  const ownerProject = useRef(project);
  useEffect(() => { ownerProject.current = project; }, [project]);
  useEffect(() => {
    const listRun = listGeneration;
    const compareRun = compareGeneration;
    mounted.current = true;
    return () => { mounted.current = false; listRun.current++; compareRun.current++; };
  }, []);
  const selected = baselines.find((b) => b.id === selectedId) ?? null;
  const readiness = job ? getBaselineEligibility(job) : null;
  const eligible = readiness?.eligible ?? false;
  const hasPending = (readiness?.pendingCount ?? 0) > 0;
  const requiresAcknowledgement = readiness?.requiresAcknowledgement ?? false;
  const atBaselineLimit = baselineLimitReached(baselines);
  const currentUnresolvedKey = job ? baselineConditionKey(job) : '';
  const isPrepared = prepared !== null;
  const prepIsCurrent = !!prepared && baselinePreparationIsCurrent(prepared,job,currentUnresolvedKey,phase==='ready',stale);
  const compareIsCurrent = !!(job && comparisonIsFresh({result:comparison,scopeRevision:job.scopeRevision,docRevision:job.docRevision,selectedBaselineId:selectedId,stale}));
  const comparing = !!(compareRequest && job && compareRequest.job === job.id && compareRequest.baseline === selectedId && compareRequest.scope === job.scopeRevision && compareRequest.doc === job.docRevision);

  const refreshList = useCallback(async (quiet = false): Promise<BaselineSummary[] | null> => {
    if (!job || job.id !== ownerProject.current.job?.id || (listRetryAt !== null && Date.now() < listRetryAt)) return null;
    const gen = ++listGeneration.current;
    setListPhase((previous) => quiet && previous === 'loaded' ? 'refreshing' : 'loading');
    setListError(''); setListRecovery('retry'); setListRetryAt(null);
    try {
      const result = await request('listBaselines', { id: job.id }, undefined);
      if (gen !== listGeneration.current || ownerProject.current.job?.id !== job.id) return null;
      const parsed = result.map((item) => BaselineSummary.parse(item));
      setBaselines(parsed);
      setConfirmedCreation(current => current && parsed.some(item => item.id === current.id) ? null : current);
      setListPhase('loaded');
      setListRecovery('retry'); setListRetryAt(null);
      setSelectedId((current) => current && parsed.some((item) => item.id === current) ? current : '');
      return parsed;
    } catch (error) {
      if (gen !== listGeneration.current || ownerProject.current.job?.id !== job.id) return null;
      setListPhase('error');
      const presentation = presentBaselineReadError('list', error);
      setListError(presentation.message);
      setListRecovery(presentation.recovery);
      setListRetryAt(presentation.retryAfterSeconds ? Date.now() + presentation.retryAfterSeconds * 1000 : null);
      return null;
    }
  }, [job, listRetryAt]);

  useEffect(() => {
    if (!active) { wasActive.current = false; listGeneration.current++; return; }
    const entered = !wasActive.current;
    wasActive.current = true;
    if (!job || phase !== 'ready' || stale) { listGeneration.current++; return; }
    if (!entered && listPhase !== 'idle') return;
    const runRef = listGeneration;
    const gen = ++runRef.current;
    const projectId = job.id;
    request('listBaselines', { id: projectId }, undefined).then(result => {
      if (!mounted.current || gen !== runRef.current || ownerProject.current.job?.id !== projectId) return;
      const parsed = result.map(item => BaselineSummary.parse(item));
      setBaselines(parsed);
      setConfirmedCreation(current => current && parsed.some(item => item.id === current.id) ? null : current);
      setSelectedId(current => current && parsed.some(item => item.id === current) ? current : '');
      setListRecovery('retry'); setListRetryAt(null);
      setListPhase('loaded');
    }).catch(error => {
      if (!mounted.current || gen !== runRef.current || ownerProject.current.job?.id !== projectId) return;
      setListPhase('error');
      const presentation = presentBaselineReadError('list', error);
      setListError(presentation.message);
      setListRecovery(presentation.recovery);
      setListRetryAt(presentation.retryAfterSeconds ? Date.now() + presentation.retryAfterSeconds * 1000 : null);
    });
  }, [active, job, phase, stale, listPhase]);

  useEffect(() => { compareGeneration.current++; }, [job?.id, job?.scopeRevision, job?.docRevision, selectedId, stale]);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isPrepared || !dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, [isPrepared]);

  const beginCreate = () => {
    if (!job || !eligible || !project.canWrite || listPhase !== 'loaded' || atBaselineLimit) return;
    setCreateMessage(''); setCreateNeedsSignIn(false); setAmbiguousOutcome(false); setAmbiguousRecoveryReady(false); setExplicitRetry(false);
    setPrepared({ jobId:job.id,scopeRevision:job.scopeRevision,docRevision:job.docRevision,unresolvedKey:currentUnresolvedKey,label:`Working scope · ${new Date().toLocaleDateString()}`,acknowledge:false });
  };
  const closeCreate = () => { setPrepared(null); setCreateMessage(''); setCreateNeedsSignIn(false); setCreating(false); setAmbiguousOutcome(false); setAmbiguousRecoveryReady(false); setExplicitRetry(false); };
  const updatePrepared = (next: Partial<BaselinePreparation>) => setPrepared((current) => current ? { ...current, ...next } : current);

  async function create() {
    if (!prepared || !job || !prepIsCurrent || !project.canWrite || creating || (requiresAcknowledgement && !prepared.acknowledge)) return;
    const body = createBaselineRequest(prepared);
    const origin = { id:prepared.jobId,scope:prepared.scopeRevision,doc:prepared.docRevision,key:prepared.unresolvedKey };
    setCreating(true); setCreateMessage('');
    const outcome = await project.mutate({type:'createBaseline',body});
    if (!mounted.current || ownerProject.current.job?.id !== origin.id) return;
    const saved = outcome.baseline;
    if (saved) {
      setCreateNeedsSignIn(false);
      setAmbiguousOutcome(false); setAmbiguousRecoveryReady(false); setExplicitRetry(false);
      setConfirmedCreation(saved);
      if (ownerProject.current.job.scopeRevision !== origin.scope || ownerProject.current.job.docRevision !== origin.doc) {
        setCreateMessage('The baseline was saved at the prepared revision, but this project has since changed. Refresh history to verify it.');
      } else {
        setSelectedId(saved.id); setCreateMessage('Working baseline saved.'); setPrepared(null);
      }
      await refreshList(true);
      setSelectedId(saved.id);
      if (ownerProject.current.job?.id === origin.id) { setPrepared(null); setCreating(false); }
      return;
    }
    const code = outcome.code || 'NETWORK';
    const failure = presentBaselineCreateError(code);
    setCreateNeedsSignIn(code === 'UNAUTHORIZED');
    if (code === 'RATE_LIMITED') {
      setCreateMessage(`${failure.message} No automatic retry was made.`);
      setCreating(false);
      return;
    }
    if (!failure.ambiguous) {
      setPrepared(null); setCreateMessage(`${failure.message} The prepared request was discarded; review current project state.`);
    } else {
      setCreateMessage(`${failure.message} No automatic retry was made.`);
      setAmbiguousOutcome(true);
    }
    setCreating(false);
    const refreshed = await refreshList(true);
    if (!mounted.current || ownerProject.current.job?.id !== origin.id) return;
    const reconciliation = reconcileBaselineHistory(refreshed, origin.scope, origin.doc);
    if (reconciliation.kind === 'found') {
      setSelectedId(reconciliation.baseline.id);
      setPrepared(null);
      setAmbiguousOutcome(false); setAmbiguousRecoveryReady(false);
      if (code === 'INVALID_STATE') setCreateMessage(`A baseline already exists for scope r${origin.scope} and document r${origin.doc}. The saved record is selected; no retry was made.`);
      else setCreateMessage(`A baseline at scope r${origin.scope} and document r${origin.doc} is present in refreshed history. The outcome was not retried.`);
    } else if (reconciliation.kind === 'confirmed-absent' && failure.ambiguous) {
      setAmbiguousRecoveryReady(true);
      setExplicitRetry(false);
      setPrepared(current => current ? { ...current, acknowledge: false } : current);
    } else if (reconciliation.kind === 'unavailable' && failure.ambiguous) {
      setAmbiguousOutcome(true);
      setAmbiguousRecoveryReady(false);
      setExplicitRetry(false);
    }
  }

  async function compare() {
    if (!job || !selected || !project.canWrite || compareIsCurrent || (compareRetryAt !== null && Date.now() < compareRetryAt)) return;
    const gen = ++compareGeneration.current, origin = {job:job.id,baseline:selected.id,scope:job.scopeRevision,doc:job.docRevision};
    setCompareRequest(origin); setCompareError(''); setCompareRecovery('retry'); setCompareRetryAt(null); setComparison(null);
    try {
      const result = await request('compareBaseline',{id:origin.job},{baselineId:origin.baseline,expectedScopeRevision:origin.scope,expectedDocRevision:origin.doc});
      const latest = ownerProject.current.job;
      if (gen !== compareGeneration.current || latest?.id !== origin.job || latest.scopeRevision !== origin.scope || latest.docRevision !== origin.doc || ownerProject.current.stale || selectedId !== origin.baseline) return;
      setComparison(result);
    } catch (error) {
      if (gen !== compareGeneration.current || ownerProject.current.job?.id !== origin.job) return;
      const presentation = presentBaselineReadError('compare', error);
      setCompareError(presentation.message);
      setCompareRecovery(presentation.recovery);
      setCompareRetryAt(presentation.retryAfterSeconds ? Date.now() + presentation.retryAfterSeconds * 1000 : null);
      const code = error instanceof ApiError ? error.code : '';
      if (code === 'REVISION_CONFLICT') { setComparison(null); project.retry(); }
      if (code === 'NOT_FOUND') {
        const refreshed = await refreshList(true);
        if (refreshed && !refreshed.some(item => item.id === origin.baseline)) setSelectedId('');
      }
    } finally {
      if (gen === compareGeneration.current) setCompareRequest(null);
    }
  }

  const filtered = useMemo(() => comparison?.requirementChanges.filter((change) => filter === 'all' || change.kind === filter) ?? [], [comparison,filter]);
  if (phase === 'loading' || !job) return <section className={card}><p role="status" className="text-sm text-ink-muted">{phase === 'loading' ? 'Loading project before baseline history…' : 'Baseline history is unavailable without the project.'}</p></section>;

  return <div className="min-w-0 space-y-5">
    <header className={`${card} flex flex-wrap items-start justify-between gap-4`}>
      <div><p className="text-xs font-semibold uppercase tracking-wide text-primary">Scope version intelligence</p><h2 className="mt-1 font-display text-2xl text-primary-dark">Versions</h2><p className="mt-1 max-w-3xl text-sm text-ink-muted">Compare saved working baselines with the current reviewed scope. A baseline is not client approval or contractual acceptance.</p><p className="mt-2 text-sm text-ink">Current scope r{job.scopeRevision} · document r{job.docRevision} · <VerdictBadge verdict={job.compile.verdict} /></p></div>
      <div className="flex flex-wrap gap-2"><button type="button" className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-primary-dark disabled:opacity-50" disabled={listPhase === 'loading' || listPhase === 'refreshing' || phase !== 'ready' || stale} onClick={() => void refreshList(true)}>{listPhase === 'refreshing' ? 'Refreshing…' : 'Refresh history'}</button><button type="button" className={button} disabled={!eligible || !project.canWrite || listPhase !== 'loaded' || atBaselineLimit} onClick={beginCreate}>Save working baseline</button></div>
    </header>
    {(phase !== 'ready' || stale) && <p role="alert" className="rounded-xl border border-status-warning-border bg-status-warning-surface p-3 text-sm text-status-warning">The project snapshot is stale or unavailable. Refresh the project before comparing or preparing a baseline.</p>}
    {!prepared && (createMessage || confirmedCreation) && <div role={createMessage.startsWith('Working baseline saved') ? 'status' : 'alert'} className="rounded-xl border border-line bg-bg p-3 text-sm text-ink"><p>{createMessage || 'A baseline was saved successfully; refreshed history is not yet available.'} {createNeedsSignIn&&<Link href={LOGIN_PATH} className="font-semibold underline">Sign in</Link>}</p>{confirmedCreation&&<p className="mt-1">Saved v{confirmedCreation.version} · {confirmedCreation.label} · scope r{confirmedCreation.scopeRevision} · document r{confirmedCreation.docRevision} · {confirmedCreation.includedCount} included</p>}</div>}
    {!eligible && <section className="rounded-xl border border-status-warning-border bg-status-warning-surface p-4 text-sm text-status-warning"><h3 className="font-semibold">Baseline not yet available</h3><p className="mt-1">Review and include at least one confirmed feature or deliverable before saving a baseline. Nothing will be automatically accepted.</p><Link href={`${base}?tab=compile`} className="mt-2 inline-block font-semibold underline">Review the requirement ledger</Link></section>}
    {atBaselineLimit && <p role="status" className="rounded-xl border border-status-warning-border bg-status-warning-surface p-3 text-sm text-status-warning">This project has reached the 20-baseline limit. Existing baselines remain available; the limit is enforced by the server.</p>}
    <section className={card} aria-labelledby="history-heading"><div className="flex flex-wrap items-center justify-between gap-3"><h3 id="history-heading" className="font-display text-xl text-primary-dark">Baseline history</h3>{listPhase === 'refreshing' && <span role="status" className="text-xs text-ink-muted">Refreshing history…</span>}</div>
      {(listPhase === 'loading' || (active && listPhase === 'idle')) && <p role="status" className="mt-3 text-sm text-ink-muted">Loading saved baselines…</p>}
      {listPhase === 'error' && <div role="alert" className="mt-3 rounded-xl border border-status-error-border bg-status-error-surface p-3 text-sm text-status-error"><p>{listError}</p>{baselines.length > 0 && <p className="mt-1">Previously loaded history remains visible and may be stale.</p>}{listRecovery === 'sign-in' ? <Link href={LOGIN_PATH} className="mt-2 inline-block min-h-11 font-semibold underline">Sign in</Link> : listRecovery === 'refresh-project' ? <button type="button" className="mt-2 min-h-11 font-semibold underline" onClick={project.retry}>Refresh project</button> : <button type="button" className="mt-2 min-h-11 font-semibold underline disabled:opacity-60" disabled={listRetryIn > 0} onClick={() => void refreshList(true)}>{listRetryIn > 0 ? `Try again in ${listRetryIn}s` : 'Retry loading baselines'}</button>}</div>}
      {listPhase === 'loaded' && baselines.length === 0 && <div className="mt-3 rounded-xl border border-dashed border-line p-5"><p className="font-semibold text-ink">No baselines saved yet</p><p className="mt-1 text-sm text-ink-muted">Save a working baseline to track how your reviewed scope changes over time.</p><button type="button" className="mt-3 min-h-11 font-semibold text-primary underline" disabled={!eligible || !project.canWrite || listPhase !== 'loaded' || atBaselineLimit} onClick={beginCreate}>Save first baseline</button></div>}
      <ul className="mt-3 grid gap-3 md:grid-cols-2">{baselines.map((baseline) => <li key={baseline.id}><button type="button" aria-pressed={selectedId === baseline.id} onClick={() => {compareGeneration.current++;setCompareRequest(null);setSelectedId(baseline.id);setComparison(null);}} className={`w-full rounded-xl border p-4 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${selectedId === baseline.id ? 'border-primary bg-lavenderSoft/50' : 'border-line bg-surface hover:bg-lavenderSoft/20'}`}><span className="flex flex-wrap items-center justify-between gap-2"><strong className="text-ink">v{baseline.version} · {baseline.label}</strong><VerdictBadge verdict={baseline.verdict}/></span><span className="mt-2 block text-xs text-ink-muted">{formatAbsolute(baseline.createdAt)} · scope r{baseline.scopeRevision} · document r{baseline.docRevision}</span><span className="mt-1 block text-xs text-ink-muted">{baseline.includedCount} included · {baseline.blockersCount} blockers · {baseline.warningsCount} warnings</span></button></li>)}</ul>
    </section>
    {selected && <section className={`${card} space-y-4`} aria-labelledby="compare-heading"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 id="compare-heading" className="font-display text-xl text-primary-dark">Compare with current scope</h3><p className="text-sm text-ink-muted">Selected: v{selected.version} · {selected.label} · saved at scope r{selected.scopeRevision}, document r{selected.docRevision}</p></div><button type="button" className={button} disabled={comparing || !project.canWrite || stale || compareRetryIn > 0} onClick={() => void compare()}>{comparing ? 'Comparing…' : compareIsCurrent ? 'Compared' : 'Compare current scope'}</button></div>
      {compareError && <div role="alert" className="rounded-xl border border-status-error-border bg-status-error-surface p-3 text-sm text-status-error"><p>{compareError}</p>{compareRecovery === 'sign-in' ? <Link href={LOGIN_PATH} className="mt-2 inline-block min-h-11 font-semibold underline">Sign in</Link> : compareRecovery === 'refresh-project' ? <button type="button" className="mt-2 min-h-11 font-semibold underline" onClick={project.retry}>Refresh project</button> : compareRecovery === 'refresh-history' ? <button type="button" className="mt-2 min-h-11 font-semibold underline" disabled={listPhase === 'refreshing'} onClick={() => void refreshList(true)}>Refresh baseline history</button> : compareRetryIn > 0 ? <p className="mt-1">Try again in {compareRetryIn}s.</p> : <p className="mt-1">Use “Compare current scope” to retry.</p>}</div>}
      {comparison && !compareIsCurrent && <p role="alert" className="rounded-xl border border-status-warning-border bg-status-warning-surface p-3 text-sm text-status-warning">This comparison is stale because the project or selected baseline changed. Run a fresh comparison.</p>}
      {comparison && compareIsCurrent && <>
        {comparison.potentialScopeExpansion && <aside className="rounded-xl border border-status-warning-border bg-status-warning-surface p-4 text-status-warning"><h4 className="font-semibold">Potential scope expansion</h4><p className="mt-1 text-sm">Additional reviewed requirements are now included compared with this baseline. Discuss possible scope, budget or schedule implications with the client; this is not a legal or cost determination.</p></aside>}
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3 lg:grid-cols-6">{Object.entries(comparisonCounts(comparison)).map(([key,value])=>{const label:Record<string,string>={added:'Added',modified:'Modified',removed:'Removed',pending:'Pending',changedTests:'Changed tests',provenance:'Evidence changes'};return [label[key],value] as const;}).map(([label,value])=><div key={String(label)} className="rounded-xl bg-bg p-3"><dt className="text-xs text-ink-muted">{label}</dt><dd className="mt-1 text-lg font-semibold text-ink">{value}</dd></div>)}</dl>
        <p className="text-sm text-ink">Current compiler: <VerdictBadge verdict={comparison.currentVerdict}/> · {comparison.currentBlockers.length} blockers · {comparison.currentWarnings.length} warnings.</p>
        {comparison.presentationChanged && <p className="rounded-lg border border-line bg-bg p-3 text-sm text-ink">The brief presentation differs from the saved baseline. This is separate from requirement changes.</p>}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter requirement changes">{(['all','added','modified','removed'] as const).map((kind)=><button key={kind} type="button" aria-pressed={filter===kind} onClick={()=>setFilter(kind)} className={`min-h-11 rounded-full border px-4 text-sm capitalize ${filter===kind?'border-primary bg-lavenderSoft text-primary-dark':'border-line text-ink-muted'}`}>{kind==='all'?'All changes':kind}</button>)}</div>
        <section><h4 className="font-semibold text-ink">Requirement changes</h4>{filtered.length===0?<p className="mt-2 text-sm text-ink-muted">No {filter==='all'?'material requirement changes':`${filter} requirements`} in this comparison.</p>:<ul className="mt-3 space-y-3">{filtered.map((change)=><li key={change.id} className="rounded-xl border border-line p-3"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h5 className="font-semibold capitalize text-ink">{change.kind} requirement</h5><span className="text-xs text-ink-muted">ID {change.id}</span></div>{change.kind==='added'?<RequirementCard value={change.after} label="Included now · not included in baseline" tone="added"/>:change.kind==='removed'?<RequirementCard value={change.before} label="Included in baseline · no longer included" tone="removed"/>:<><p className="mb-2 text-xs text-status-warning">Changed fields: {change.changedFields.join(', ')}</p><div className="grid min-w-0 gap-3 lg:grid-cols-2"><RequirementCard value={change.before} label="Baseline" tone="modified"/><RequirementCard value={change.after} label="Current" tone="modified"/></div></>}{comparison.provenanceChangedIds.includes(change.id)&&<p className="mt-2 rounded-lg border border-status-warning-border p-2 text-sm text-status-warning">Supporting evidence changed. Historical source text is not included in this comparison; review current evidence in Compile.</p>}</li>)}</ul>}</section>
        {comparison.provenanceChangedIds.some(id=>!comparison.requirementChanges.some(c=>c.id===id))&&<section className="rounded-xl border border-status-warning-border p-3"><h4 className="font-semibold text-ink">Evidence-only changes</h4><p className="mt-1 text-sm text-ink-muted">Supporting evidence changed without a material requirement change. Historical evidence details are not exposed.</p><ul className="mt-2 list-inside list-disc text-sm text-ink">{comparison.provenanceChangedIds.filter(id=>!comparison.requirementChanges.some(c=>c.id===id)).map(id=><li key={id}>{job.state.requirements.find(r=>r.id===id)?.title ?? `Requirement ${id}`} · <Link href={`${base}?tab=compile&focus=${encodeURIComponent(id)}`} className="font-semibold text-primary underline">Review current evidence</Link></li>)}</ul></section>}
        {comparison.pendingCurrent.length>0&&<section className="rounded-xl border border-line bg-bg p-3"><h4 className="font-semibold text-ink">Pending review — not included in current reviewed scope</h4><ul className="mt-2 grid gap-3">{comparison.pendingCurrent.map(r=><li key={r.id}><RequirementCard value={r} label="Pending · not an agreed addition"/><Link href={`${base}?tab=compile&focus=${encodeURIComponent(r.id)}`} className="mt-1 inline-block text-sm font-semibold text-primary underline">Review requirement</Link></li>)}</ul></section>}
        <section><h4 className="font-semibold text-ink">Affected compiler decisions</h4>{comparison.testChanges.length===0?<p className="mt-2 text-sm text-ink-muted">No affected compiler tests were returned. This does not certify the scope as compiled.</p>:<ul className="mt-2 space-y-3">{comparison.testChanges.map(change=><li key={change.id} className="rounded-xl border border-line p-3"><p className="break-all text-xs text-ink-muted">Test {change.id}</p><ul className="mt-1 flex flex-wrap gap-2">{change.flags.map(flag=><li key={flag} className="rounded-full bg-status-warning-surface px-2 py-1 text-xs font-semibold text-status-warning">{TEST_FLAGS[flag] ?? flag}</li>)}</ul><div className="mt-3 grid gap-3 lg:grid-cols-2">{change.before&&<div><p className="text-xs font-semibold text-ink-muted">Baseline</p><p className="mt-1 text-sm text-ink">{change.before.question}</p><p className="text-xs text-ink-muted">{change.before.active?'Active':'Inactive'} · {change.before.state} · {change.before.blocking?'blocking':'non-blocking'} · owner {change.before.owner}{change.before.decisionText?` · decision: ${change.before.decisionText}`:''}</p></div>}{change.after&&<div><p className="text-xs font-semibold text-ink-muted">Current</p><p className="mt-1 text-sm text-ink">{change.after.question}</p><p className="text-xs text-ink-muted">{change.after.active?'Active':'Inactive'} · {change.after.state} · {change.after.blocking?'blocking':'non-blocking'} · owner {change.after.owner}{change.after.decisionText?` · decision: ${change.after.decisionText}`:''}</p></div>}</div></li>)}</ul>}<Link href={`${base}?tab=compile`} className="mt-3 inline-block text-sm font-semibold text-primary underline">Open compiler</Link></section>
      </>}
    </section>}
    {prepared && <dialog ref={dialogRef} onCancel={event=>{event.preventDefault();if(!creating)closeCreate();}} aria-labelledby="baseline-dialog-title" className="m-auto max-h-[90vh] w-[min(94vw,38rem)] overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-pop backdrop:bg-black/50"><form onSubmit={event=>{event.preventDefault();void create();}}><h3 id="baseline-dialog-title" className="font-display text-xl text-primary-dark">Save working baseline</h3><p className="mt-2 text-sm text-ink-muted">Captures the current reviewed working scope for future comparison. It does not represent client approval or contractual acceptance.</p>
      <label htmlFor="baseline-label" className="mt-4 block text-sm font-semibold text-ink">Baseline label<input id="baseline-label" autoFocus maxLength={80} value={prepared.label} onChange={event=>updatePrepared({label:event.target.value})} className={field}/></label><p className="mt-1 text-xs text-ink-muted">{prepared.label.length}/80 characters</p>
      <div className="mt-3 rounded-xl bg-bg p-3 text-sm text-ink"><p>Scope r{prepared.scopeRevision} · document r{prepared.docRevision}</p><p className="mt-1">Included requirements: {job.state.requirements.filter(included).length}. Compiler: {job.compile.verdict}; {job.compile.blockers.length} blockers, {job.compile.warnings.length} warnings; {job.state.requirements.filter(r=>r.disposition!=='excluded'&&!included(r)).length} pending candidates.</p></div>
      {requiresAcknowledgement&&<div className="mt-3 rounded-xl border border-status-warning-border bg-status-warning-surface p-3 text-sm text-status-warning"><p className="font-semibold">Unresolved conditions remain</p><ul className="mt-2 list-inside list-disc">{job.compile.blockers.map(d=><li key={d.id}>Blocker: {d.message}</li>)}{job.compile.warnings.map(d=><li key={d.id}>Warning: {d.message}</li>)}{hasPending&&<li>One or more candidates remain pending review and are not included.</li>}</ul><label className="mt-3 flex min-h-11 items-start gap-3"><input type="checkbox" checked={prepared.acknowledge} onChange={event=>updatePrepared({acknowledge:event.target.checked})} className="mt-1 h-4 w-4"/><span>I understand that this working baseline contains unresolved scope items and is not client-approved.</span></label></div>}
      {!prepIsCurrent&&<p role="alert" className="mt-3 text-sm text-status-error">The project changed while this dialog was open. This preparation has been invalidated. Close it, refresh the project, and review again.</p>}{createMessage&&<p role={createMessage.startsWith('Working baseline saved')?'status':'alert'} className="mt-3 text-sm text-status-warning">{createMessage} {createNeedsSignIn&&<Link href={LOGIN_PATH} className="font-semibold underline">Sign in</Link>}</p>}
      {ambiguousOutcome&&!ambiguousRecoveryReady&&<div className="mt-3 rounded-xl border border-status-warning-border bg-status-warning-surface p-3 text-sm text-status-warning"><p>Creation outcome is uncertain. Do not retry until history refresh succeeds.</p>{listPhase==='error'&&<p role="alert" className="mt-2 font-semibold">Baseline history could not be refreshed. The save outcome is still uncertain; do not submit again until a history refresh succeeds.</p>}<button type="button" className="mt-2 min-h-11 font-semibold text-primary underline" disabled={listPhase==='refreshing'||listRetryIn>0} onClick={async()=>{const rows=await refreshList(true);const reconciliation=reconcileBaselineHistory(rows,prepared.scopeRevision,prepared.docRevision);if(reconciliation.kind==='unavailable'){setAmbiguousOutcome(true);setAmbiguousRecoveryReady(false);setExplicitRetry(false);return;}if(reconciliation.kind==='found'){setSelectedId(reconciliation.baseline.id);setPrepared(null);setAmbiguousOutcome(false);setAmbiguousRecoveryReady(false);setExplicitRetry(false);setCreateMessage('A baseline exists for these exact revisions and is selected; no retry was made.');}else{setAmbiguousRecoveryReady(true);setExplicitRetry(false);setPrepared(current=>current?{...current,acknowledge:false}:current);}}}>{listRetryIn>0?`Try again in ${listRetryIn}s`:'Refresh baseline history'}</button></div>}
      {ambiguousRecoveryReady&&<label className="mt-3 flex items-start gap-3 rounded-xl border border-status-warning-border p-3 text-sm"><input type="checkbox" checked={explicitRetry} onChange={event=>setExplicitRetry(event.target.checked)} className="mt-1 h-4 w-4"/><span>I refreshed the baseline history and confirmed there is no baseline for these exact revisions. I explicitly want to submit one new creation attempt.</span></label>}
      <div className="mt-5 flex flex-wrap gap-3"><button type="submit" className={button} disabled={creating||!prepIsCurrent||!project.canWrite||!eligible||CreateBaseline.shape.label.safeParse(prepared.label).success===false||(requiresAcknowledgement&&!prepared.acknowledge)||(ambiguousOutcome&&(!ambiguousRecoveryReady||!explicitRetry))}>{creating?'Saving…':ambiguousOutcome?'Submit explicit retry':'Save baseline'}</button><button type="button" className="min-h-11 px-3 text-sm font-semibold text-ink" disabled={creating} onClick={closeCreate}>Cancel</button></div>
      </form></dialog>}
  </div>;
}
