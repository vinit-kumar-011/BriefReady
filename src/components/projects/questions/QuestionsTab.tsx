'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { request } from '@/lib/api-client';
import type { ClarificationPlan } from '@/lib/contracts/schemas';
import { LIMITS } from '@/lib/contracts/protocol';
import { beginPlanRequest, createPreparedClarification, isLatestPlanRequest, preparedClarificationIsCurrent, type PreparedClarification } from '@/lib/brief/clarification-preparation';
import { History, Inbox, ListChecks, MessageSquare, Send, ScanSearch } from 'lucide-react';
import type { Job } from '@/lib/contracts/schemas';
import type { Project } from '@/hooks/useProject';
import { formatAbsolute, shortId } from '@/lib/dashboard/format';
import { card } from '../ProjectOverview';
import { button } from '../SourcesTab';
import { Modal } from './Modal';
import { liveShareUrl, responseCounts } from '@/lib/brief/stage4-guards';
import { PrepareQuestionnaireDialog } from './PrepareQuestionnaireDialog';
import { ShareQuestionnaireDialog } from './ShareQuestionnaireDialog';
import { ImpactPreview, ResponseReviewDrawer } from './ResponseReviewDrawer';
import { DASH, OWNER, REVIEW, adaptiveDisabledReason, adaptiveRecommendationTitle, byNewest, chip, openQuestionnaire, routeDecisions, standardPreparationDisabledReason, subtle, words, type Item } from './model';

function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return <section className={card}><h3 className="mb-3 flex items-center gap-2 font-display text-xl text-primary-dark">{icon}{title}</h3>{children}</section>;
}

function QuestionCard({ item, base, onReview }: { item: Item; base: string; onReview: (() => void) | null }) {
  const { test, question } = item;
  return <li data-focus-id={test.id} className="rounded-xl border border-line p-4">
    <div className="flex flex-wrap gap-2">
      {item.recommended && <span className={chip}>Recommended next</span>}
      <span className={chip}>{OWNER[test.owner]}</span>
      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${test.blocking ? 'bg-status-error-surface text-status-error' : 'bg-status-warning-surface text-status-warning'}`}>{test.blocking ? 'Blocking' : 'Non-blocking'}</span>
    </div>
    <p className="mt-2 break-words font-semibold text-ink">{question?.wording ?? test.question}</p>
    {test.clientQuestion && test.owner !== 'freelancer' && test.clientQuestion !== question?.wording && <p className="break-words text-sm text-ink-muted">Client wording: {test.clientQuestion}</p>}
    <p className="mt-1 break-words text-xs capitalize text-ink-muted">{words(item.state)}, priority {test.priority}, {words(test.key)}, {item.requirement ? `requirement: ${item.requirement}` : 'project-wide'}</p>
    {question?.kind === 'choice' && <p className="mt-1 break-words text-xs text-ink-muted">Options: {question.options.map((o) => o.label).join(' / ')}</p>}
    <div className="mt-1 flex flex-wrap items-center gap-4">
      {item.state === 'submitted' ? (onReview ? <button type="button" className={subtle} onClick={onReview}>Review submitted answer</button> : <span className="text-xs text-ink-muted">Answer submitted</span>)
        : test.owner === 'freelancer' ? <Link href={`${base}?tab=compile`} className={subtle}>Resolve in Compile</Link>
        : item.clientEligible ? <span className="text-xs font-semibold text-primary-dark">Can be sent to the client</span>
        : <span className="text-xs text-ink-muted">Not eligible for the client questionnaire</span>}
      {test.owner === 'both' && item.state === 'unresolved' && <Link href={`${base}?tab=compile`} className={subtle}>Or resolve it yourself</Link>}
    </div>
  </li>;
}

function QuestionnaireHistory({ job, onInspect }: { job: Job; onInspect: (id: string) => void }) {
  const events = job.events.filter((e) => e.type.startsWith('questionnaire_') || e.type.startsWith('response_')).sort(byNewest);
  if (!job.questionnaires.length && !events.length) return <p className="text-sm text-ink-muted">No questionnaires yet.</p>;
  return <div className="space-y-4">
    <ul className="space-y-3">
      {[...job.questionnaires].sort(byNewest).map((q) => <li key={q.id}><details className="rounded-xl border border-line p-3">
        <summary className="cursor-pointer text-sm font-semibold text-ink">Questionnaire {shortId(q.id)}, <span className="capitalize">{q.status}</span></summary>
        <p className="mt-1 text-xs text-ink-muted">Published {formatAbsolute(q.createdAt)} at scope revision {q.scopeRevision}{q.revokedAt ? `, revoked ${formatAbsolute(q.revokedAt)}` : ''}</p>
        <ol className="mt-2 ml-4 list-decimal space-y-1 text-sm text-ink">{q.questions.map((x) => <li key={x.id} className="break-words">{x.wording}</li>)}</ol>
        {job.responses.filter((r) => r.questionnaireId === q.id).map((r) => <button key={r.id} type="button" className={`${subtle} block`} onClick={() => onInspect(r.id)}>Response {shortId(r.id)}: {REVIEW[r.reviewState]}{r.stale ? ', stale' : ''}</button>)}
      </details></li>)}
    </ul>
    {events.length > 0 && <ol className="max-h-72 space-y-3 overflow-y-auto pr-1">
      {events.map((e) => <li key={e.id}><p className="break-words text-sm text-ink">{e.summary}</p><p className="text-xs text-ink-muted">{formatAbsolute(e.createdAt)}, scope revision {e.scopeRevision}</p></li>)}
    </ol>}
  </div>;
}

export function QuestionsTab({ project, base }: { project: Project; base: string }) {
  const { job, canWrite, phase, busy, stale, blocked, wait } = project;
  const items = useMemo(() => (job ? routeDecisions(job) : []), [job]);
  const current = job ? openQuestionnaire(job) : null;
  const [selected, setSelected] = useState<string[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [link, setLink] = useState<{ questionnaireId: string; url: string } | null>(null);
  const [sharing, setSharing] = useState(false);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [planRefresh, setPlanRefresh] = useState(0);
  const planRequestGeneration = useRef({ current: 0 });
  const [plan, setPlan] = useState<ClarificationPlan | null>(null);
  const [planError, setPlanError] = useState('');
  const [adaptiveIds, setAdaptiveIds] = useState<string[]>([]);
  const [prepared, setPrepared] = useState<PreparedClarification | null>(null);
  const [prepareNotice, setPrepareNotice] = useState('');
  const [publishingNext, setPublishingNext] = useState(false);
  useEffect(() => {
    let live = true;
    const generation = beginPlanRequest(planRequestGeneration.current);
    if (!job) return () => { live = false; };
    request('getClarificationPlan', { id: job.id }, undefined).then((p) => { if (live && isLatestPlanRequest(planRequestGeneration.current, generation)) { setPlan(p); setPlanError(''); } }).catch(() => { if (live && isLatestPlanRequest(planRequestGeneration.current, generation)) { setPlan(null); setPlanError('Could not load the compiler clarification plan. Refresh to try again.'); } });
    return () => { live = false; };
  }, [job, planRefresh]);
  // The raw share URL lives only in this component and only while its questionnaire is still the active one.
  const shareUrl = job ? liveShareUrl(job, link) : null;
  const none = (text: string) => (job ? text : phase === 'loading' ? 'Loading...' : 'Unavailable until the project loads. Use Refresh above.');
  const active = job?.state.tests.filter((t) => t.active) ?? [];
  const eff = (id: string, fallback: string) => job?.effectiveTestStates[id] ?? fallback;
  const eligible = items.filter((i) => i.clientEligible);
  const counts = job ? responseCounts(job) : null;
  const awaiting = job?.responses.filter((r) => r.reviewState === 'submitted' && !r.stale) ?? [];
  const actionableFirst = (r: Job['responses'][number]) => (r.reviewState === 'submitted' && !r.stale ? 0 : 1);
  const responses = [...(job?.responses ?? [])].sort((a, b) => actionableFirst(a) - actionableFirst(b) || Date.parse(b.submittedAt) - Date.parse(a.submittedAt));
  const currentStale = !!job && !!current && current.scopeRevision !== job.scopeRevision;
  const show = (n: number) => (job ? n : DASH);
  const stats: [string, number | string][] = [
    ['Unresolved decisions', show(active.filter((t) => eff(t.id, t.state) === 'unresolved').length)],
    ['Client-eligible questions', show(eligible.length)],
    [counts && counts.stale ? `Responses awaiting review (${counts.stale} stale)` : 'Responses awaiting review', show(counts?.actionable ?? 0)],
    ['Resolved decisions', show(active.filter((t) => eff(t.id, t.state) === 'resolved').length)],
  ];
  const prepareReason = standardPreparationDisabledReason(job, canWrite, busy, eligible.length, stale, blocked, wait);
  const canPrepare = !prepareReason;
  const status = !job ? `Questionnaire ${DASH}` : current ? `Questionnaire ${current.status}${currentStale ? ', stale' : ''}` : 'No open questionnaire';
  const responseFor = (testId: string) => awaiting.find((r) => job?.questionnaires.find((q) => q.id === r.questionnaireId)?.questions.some((q) => q.testIds.includes(testId)));

  async function publish(ids: string[], expectedScopeRevision: number) {
    const r = await project.mutate({ type: 'publish', body: { expectedScopeRevision, selectedTestIds: ids } });
    if (r.published) { setLink(r.published); setSelected([]); setPreparing(false); setSharing(true); }
  }
  const preparationCurrent = !!(prepared && job && plan && preparedClarificationIsCurrent(prepared, job, plan, adaptiveIds));
  async function publishNext() {
    if (!job || !plan || !prepared || !preparationCurrent || !canWrite || busy || publishingNext) return;
    setPublishingNext(true);
    try {
      // Re-read the authoritative plan immediately before sending the one-shot write.
      const [fresh, freshJob] = await Promise.all([
        request('getClarificationPlan', { id: job.id }, undefined),
        request('getJob', { id: job.id }, undefined),
      ]);
      if (!preparedClarificationIsCurrent(prepared, freshJob, fresh, adaptiveIds)) {
        setPlan(fresh); setPrepared(null); setPrepareNotice('The clarification state changed. Review the current recommendations and prepare a new replacement.');
        return;
      }
      const result = await project.mutate({ type: 'publishNext', body: { expectedScopeRevision: prepared.scopeRevision, previousQuestionnaireId: prepared.previousQuestionnaireId, selectedTestIds: [...prepared.selectedTestIds], confirmReplace: true } });
      if (result.published) { setLink(result.published); setSharing(true); setPrepared(null); setAdaptiveIds([]); }
      setPlanRefresh((n) => n + 1);
    } catch {
      setPlanError('Could not verify the latest clarification plan. Nothing was published; refresh the plan and prepare again.');
      setPrepared(null);
    } finally { setPublishingNext(false); }
  }
  function beginNextPreview() {
    if (!job || !plan) return;
    const next = createPreparedClarification(job, plan, adaptiveIds);
    if (!next) { setPrepareNotice('The current plan is not eligible for that selection. Refresh and choose again.'); return; }
    setPrepared(next); setPrepareNotice('');
  }
  async function revoke() {
    if (!current) return;
    if ((await project.mutate({ type: 'revoke', body: { questionnaireId: current.id } })).job) setRevoking(false);
  }

  return <div className="space-y-5">
    <section className={`${card} bg-gradient-soft`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          <h2 className="font-display text-3xl text-primary-dark">Ask what matters.</h2>
          <p className="mt-2 text-sm text-ink-muted">Open decisions come from the compiler. Send the client-owned ones as a short questionnaire, then review each response and its projected impact before anything changes in your scope.</p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <span className={chip}>{status}</span>
          <button type="button" className={`${button} inline-flex items-center gap-2`} disabled={!canPrepare} aria-describedby={!canPrepare ? 'prepare-questionnaire-reason' : undefined} onClick={() => setPreparing(true)}><Send aria-hidden className="h-4 w-4" />Prepare questionnaire</button>
          {!canPrepare && <p id="prepare-questionnaire-reason" className="max-w-xs text-xs text-ink-muted">{prepareReason}</p>}
        </div>
      </div>
    </section>

    <Section title="Adaptive clarification plan" icon={<ListChecks aria-hidden className="h-5 w-5" />}>
      {prepareNotice && <p role="alert" className="mb-2 rounded-lg bg-status-warning-surface p-2 text-sm text-status-warning">{prepareNotice}</p>}
      {planError && <p role="alert" className="text-sm text-status-warning">{planError}</p>}
      {!plan && !planError && <p className="text-sm text-ink-muted">Loading compiler plan…</p>}
      {plan && job && <>
        <p className="text-sm text-ink-muted">Compiler scope revision {plan.scopeRevision}. Next round {plan.nextRoundNumber}. {plan.canPublishNext ? 'A next round is available.' : adaptiveDisabledReason(plan, job)}</p>
        <ol aria-label="Clarification round history" className="mt-3 space-y-2">{plan.rounds.map((round) => <li key={round.questionnaireId} className="rounded-lg border border-line p-2 text-sm">Round {round.roundNumber}: <span className="capitalize">{round.status}</span>; response {round.responseState ?? 'none'}; scope revision {round.scopeRevision}; {formatAbsolute(round.createdAt)}</li>)}</ol>
        <ul className="mt-3 space-y-3">{plan.recommendations.map((rec) => <li key={rec.testId} className="rounded-lg border border-line p-3">
          <label className="flex min-h-11 items-start gap-3 text-sm"><input type="checkbox" className="mt-1 size-5 shrink-0" checked={adaptiveIds.includes(rec.testId)} disabled={!plan.canPublishNext || (!adaptiveIds.includes(rec.testId) && adaptiveIds.length >= LIMITS.questions)} onChange={(e) => setAdaptiveIds((ids) => e.target.checked ? [...ids, rec.testId] : ids.filter((id) => id !== rec.testId))}/><span className="min-w-0"><strong className="break-words">{adaptiveRecommendationTitle(rec.question.wording)}</strong><span> — {rec.explanation}{rec.blocking ? ' (blocking)' : ''}</span></span></label>
          {rec.question.kind === 'choice' && <p className="ml-8 break-words text-xs text-ink-muted">Options: {rec.question.options.map((option) => option.label).join(' / ')}</p>}
          <details className="ml-8 mt-1 text-xs text-ink-muted"><summary className="min-h-11 cursor-pointer py-2">Technical details</summary><code className="break-all">{rec.testId}</code></details>
        </li>)}</ul>
        <button type="button" className={`${button} mt-3`} disabled={!canWrite || !plan.canPublishNext || !adaptiveIds.length} onClick={beginNextPreview}>Review replacement preview</button>
      </>}
    </Section>

    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map(([label, value]) => <div key={label} className={card}><dt className="text-xs text-ink-muted">{label}</dt><dd className="mt-2 font-display text-3xl text-primary-dark">{value}</dd></div>)}
    </dl>

    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,13fr)_minmax(0,7fr)]">
      <div className="min-w-0 space-y-5">
        <Section title="Clarification questions" icon={<ListChecks aria-hidden className="h-5 w-5" />}>
          {items.length ? <ul className="space-y-3">{items.map((i) => { const r = i.state === 'submitted' ? responseFor(i.test.id) : undefined; return <QuestionCard key={i.test.id} item={i} base={base} onReview={r ? () => setReviewing(r.id) : null} />; })}</ul>
            : <p className="text-sm text-ink-muted">{none(job?.compiledAt ? 'No unresolved clarification questions are available right now.' : 'No clarification questions yet. Analyze a client-attributed source to discover which decisions need client input.')}</p>}
          {job && !job.compiledAt && <Link href={`${base}?tab=${job.state.sources.some((source) => source.speaker === 'client') ? 'compile' : 'sources'}`} className={`${subtle} inline-flex items-center gap-1`}>{job.state.sources.some((source) => source.speaker === 'client') ? <><ScanSearch aria-hidden className="h-4 w-4" />Go to Compile</> : <><ScanSearch aria-hidden className="h-4 w-4" />Add a client-attributed source</>}</Link>}
        </Section>

        <Section title="Questionnaire preparation" icon={<Send aria-hidden className="h-5 w-5" />}>
          <p className="text-sm text-ink-muted">{!job ? none('') : current ? 'A questionnaire is open. One questionnaire can be open per project.' : `${eligible.length} client-eligible question${eligible.length === 1 ? '' : 's'}. Select up to 3, preview, then publish.`}</p>
          {selected.length > 0 && !preparing && <p className="mt-1 text-sm text-ink">{selected.length} selected from before; your selection is kept.</p>}
          {selected.length > 0 && <button type="button" className={`${button} mt-3`} disabled={!canPrepare} onClick={() => setPreparing(true)}>Continue preparing</button>}
        </Section>

        <Section title="Incoming responses" icon={<Inbox aria-hidden className="h-5 w-5" />}>
          {responses.length ? <ul className="space-y-3">{responses.map((r) => <li key={r.id} className={`rounded-xl border p-3 ${actionableFirst(r) === 0 ? 'border-primary bg-lavenderSoft/30' : 'border-line opacity-90'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-ink">Response {shortId(r.id)}</p><span className={chip}>{REVIEW[r.reviewState]}</span></div>
            <p className="text-xs text-ink-muted">Submitted {formatAbsolute(r.submittedAt)}, {r.answers.length} answer{r.answers.length === 1 ? '' : 's'}, questionnaire {shortId(r.questionnaireId)}{r.reviewedAt ? `, reviewed ${formatAbsolute(r.reviewedAt)}` : ''}</p>
            {r.stale && <p className="text-xs font-semibold text-status-warning">Stale: the scope changed after publication. It cannot be accepted.</p>}
            <button type="button" className={subtle} onClick={() => setReviewing(r.id)}>{r.reviewState === 'submitted' && !r.stale ? 'Review response' : 'Inspect response'}</button>
          </li>)}</ul> : <p className="text-sm text-ink-muted">{none('No responses yet. Use Refresh to check for new answers.')}</p>}
        </Section>
      </div>

      <div className="min-w-0 space-y-5">
        <Section title="Current questionnaire" icon={<MessageSquare aria-hidden className="h-5 w-5" />}>
          {!job ? <p className="text-sm text-ink-muted">{none('')}</p> : !current ? <>
            <p className="text-sm text-ink-muted">No questionnaire is open.</p>
            {null}
          </> : <>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
              <dt className="text-ink-muted">Status</dt><dd className="capitalize text-ink">{current.status}{currentStale ? ' (stale)' : ''}</dd>
              <dt className="text-ink-muted">ID</dt><dd className="text-ink">{shortId(current.id)}</dd>
              <dt className="text-ink-muted">Published</dt><dd className="text-ink">{formatAbsolute(current.createdAt)}</dd>
              <dt className="text-ink-muted">Scope revision</dt><dd className="text-ink">{current.scopeRevision} (project now {job.scopeRevision})</dd>
              <dt className="text-ink-muted">Questions</dt><dd className="text-ink">{current.questions.length}</dd>
              <dt className="text-ink-muted">Responses</dt><dd className="text-ink">{job.responses.filter((r) => r.questionnaireId === current.id).length}</dd>
            </dl>
            {currentStale && <p className="mt-2 text-sm text-status-warning">The scope changed since publication, so its answers are stale and cannot be accepted. Revoke it and publish a new one for the current scope.</p>}
            <details className="mt-2"><summary className="cursor-pointer text-sm font-semibold text-primary">Published questions</summary>
              <ol className="mt-2 ml-4 list-decimal space-y-1 text-sm text-ink">{current.questions.map((q) => <li key={q.id} className="break-words">{q.wording}{q.kind === 'choice' ? ` (${q.options.map((o) => o.label).join(' / ')})` : ''}</li>)}</ol>
            </details>
            {shareUrl && link?.questionnaireId === current.id
              ? <button type="button" className={subtle} onClick={() => setSharing(true)}>Show share link</button>
              : <p className="mt-2 text-xs text-ink-muted">The share link was shown once, at publication, and cannot be recovered. If it is lost, revoke this questionnaire and publish a new one.</p>}
            <button type="button" className="block min-h-11 text-sm font-semibold text-status-error underline disabled:opacity-50" disabled={!canWrite} onClick={() => setRevoking(true)}>Revoke questionnaire</button>
          </>}
        </Section>

        <Section title="Scope impact" icon={<ScanSearch aria-hidden className="h-5 w-5" />}>
          {job?.reviewPreview ? <>
            <ImpactPreview job={job} />
            <button type="button" className={subtle} onClick={() => setReviewing(job.reviewPreview!.responseId)}>Open the response</button>
          </> : <p className="text-sm text-ink-muted">{none('No impact preview right now. One appears when a submitted response is waiting for review.')}</p>}
        </Section>

        <Section title="Questionnaire history" icon={<History aria-hidden className="h-5 w-5" />}>
          {job ? <QuestionnaireHistory job={job} onInspect={setReviewing} /> : <p className="text-sm text-ink-muted">{none('')}</p>}
        </Section>
      </div>
    </div>

    {prepared && plan && job && <Modal title="Review next-round replacement" onClose={() => setPrepared(null)}>
      {prepareNotice && <p role="alert" className="mb-2 rounded-lg bg-status-warning-surface p-2 text-sm text-status-warning">{prepareNotice}</p>}
      {!preparationCurrent && <div role="alert" className="mb-3 rounded-lg border border-status-warning-border bg-status-warning-surface p-3 text-sm text-status-warning">This preparation is stale because the project, plan, questionnaire, response state or selection changed. Nothing was published. Close this preview, review current recommendations, and prepare again.</div>}
      <p className="text-sm text-ink-muted">This will replace questionnaire {shortId(prepared.previousQuestionnaireId)} using the compiler-approved selection below. Existing rounds remain in history. The existing requirement identity is not changed.</p>
      <ul className="my-3 ml-4 list-disc text-sm">{prepared.selectedTestIds.map((id) => { const rec = plan.recommendations.find((r) => r.testId === id); return <li key={id}><span className="break-words">{adaptiveRecommendationTitle(rec?.question.wording ?? '')}</span>: {rec?.explanation ?? 'No longer recommended'}{rec && <details className="mt-1 text-xs text-ink-muted"><summary className="min-h-11 cursor-pointer py-2">Technical details</summary><code className="break-all">{rec.testId}</code></details>}</li>; })}</ul>
      <p className="mb-3 text-xs text-ink-muted">Prepared for scope revision {prepared.scopeRevision}. The prior questionnaire identity is retained internally for server-side validation.</p>
      <button type="button" className={button} disabled={!preparationCurrent || !canWrite || busy || publishingNext} onClick={() => void publishNext()}>{publishingNext ? 'Publishing…' : 'Confirm and publish replacement'}</button>
      <button type="button" className={`${subtle} ml-2`} onClick={() => setPrepared(null)}>Cancel</button>
    </Modal>}
    {preparing && job && <PrepareQuestionnaireDialog project={project} items={eligible} selected={selected} onSelect={setSelected} onPublish={publish} onClose={() => setPreparing(false)} />}
    {sharing && shareUrl && <ShareQuestionnaireDialog url={shareUrl} onClose={() => setSharing(false)} />}
    {reviewing && <ResponseReviewDrawer key={reviewing} project={project} responseId={reviewing} onClose={() => setReviewing(null)} />}
    {revoking && current && <Modal title="Revoke questionnaire?" onClose={() => setRevoking(false)}>
      {project.message && <p role="alert" className="mt-2 text-sm text-status-error">{project.message}</p>}
      <ul className="mt-3 ml-4 list-disc space-y-1 text-sm text-ink">
        <li>The client link stops working for new answers, as the backend allows.</li>
        <li>Its questions, responses and events stay in history.</li>
        <li>Nothing is published automatically. Prepare a new questionnaire afterwards if you still need answers.</li>
      </ul>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={button} disabled={!canWrite} onClick={() => void revoke()}>{busy ? 'Revoking...' : 'Revoke questionnaire'}</button>
        <button type="button" className={subtle} onClick={() => setRevoking(false)}>Cancel</button>
      </div>
    </Modal>}
  </div>;
}
