'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BOUNDARY_KEYS, CATEGORY_KEYS } from '@/lib/contracts/protocol';
import { FeatureKey, type Job, type RequestFor } from '@/lib/contracts/schemas';
import type { Project } from '@/hooks/useProject';
import { button } from './SourcesTab';
import { amendmentConfirmationIdentity, materialRequirementChanges, type AmendmentValues } from '@/lib/brief/amendments';
import { ScopeChangeWarning } from './shared/ScopeChangeWarning';
import { UNLIMITED_REVISIONS_NOTICE, eligibleDecisionSources, isUnlimitedRevisionsOption, sourceCanSupportDecision } from '@/lib/brief/stage4-guards';

export type Action = { type: 'review'; id: string } | { type: 'propose'; about?: string } | { type: 'resolve' | 'reopen'; id: string };
type Span = { sourceId: string; quote: string; start: number; end: number };
type Requirement = Job['state']['requirements'][number];
const field = 'br-field mt-1';
const key = (e: Span) => `${e.sourceId}:${e.start}:${e.end}`;
// Contract evidence only: candidate-only fields such as mode are dropped.
const plain = ({ sourceId, quote, start, end }: Span): Span => ({ sourceId, quote, start, end });
// Non-answers leave a decision open. The server stays authoritative; this only stops obvious ones.
const NON_ANSWER = /^(not sure|unsure|unknown|i don'?t know|don'?t know|idk|no idea|n\/?a|tbd|tbc|maybe|not decided|undecided|\?+|-+)[.!?]*$/i;
export const insufficient = (t: string) => NON_ANSWER.test(t.trim());

function EvidenceSelect({ job, known, candidates, selected, onChange }: { job: Job; known: Span[]; candidates: Set<string>; selected: Span[]; onChange: (s: Span[]) => void }) {
  const [sourceId, setSourceId] = useState('');
  const [quote, setQuote] = useState('');
  const source = job.state.sources.find((s) => s.id === sourceId);
  const found: Span[] = [];
  if (source && quote.trim()) for (let i = source.text.indexOf(quote); i >= 0 && found.length < 20; i = source.text.indexOf(quote, i + 1)) found.push({ sourceId, quote, start: i, end: i + quote.length });
  const options = [...new Map([...known, ...selected, ...found].map((e) => [key(e), plain(e)])).values()];
  return <fieldset className="mt-3 text-sm text-ink">
    <legend className="font-semibold">Evidence</legend>
    {options.map((e) => {
      const s = job.state.sources.find((x) => x.id === e.sourceId);
      const valid = s?.text.slice(e.start, e.end) === e.quote;
      const on = selected.some((x) => key(x) === key(e));
      return <label key={key(e)} className="mt-2 flex gap-2 rounded-xl border border-line p-2">
        <input type="checkbox" checked={on} disabled={!valid && !on} onChange={() => onChange(on ? selected.filter((x) => key(x) !== key(e)) : [...selected, e])} />
        <span className="break-words">{valid && s ? <>{s.text.slice(Math.max(0, e.start - 40), e.start)}<mark className="bg-accent">{e.quote}</mark>{s.text.slice(e.end, e.end + 40)}<span className="block text-xs text-ink-muted">{candidates.has(key(e)) ? 'Candidate occurrence, ' : ''}{s.speaker}, {s.reviewed ? 'reviewed' : 'not reviewed'}, position {e.start}</span></> : 'Quotation does not match its source.'}</span>
      </label>;
    })}
    <select aria-label="Source to quote from" value={sourceId} onChange={(e) => setSourceId(e.target.value)} className={field}>
      <option value="">Quote from a source...</option>
      {job.state.sources.map((s, i) => <option key={s.id} value={s.id}>{i + 1}. {s.kind}, {s.speaker}</option>)}
    </select>
    {source && <><pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-bg p-2 font-sans">{source.text}</pre>
      <textarea aria-label="Exact quotation" placeholder="Paste the exact words, then tick the right occurrence above" value={quote} onChange={(e) => setQuote(e.target.value)} className={field} /></>}
  </fieldset>;
}

export function ScopeDialog({ project, action, base, onClose }: { project: Project; action: Action; base: string; onClose: () => void }) {
  const { job, canWrite } = project;
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  const req: Requirement | undefined = action.type === 'review' ? job?.state.requirements.find((r) => r.id === action.id) : undefined;
  const test = action.type === 'resolve' || action.type === 'reopen' ? job?.state.tests.find((t) => t.id === action.id) : undefined;
  const question = job?.compile.manualQuestions.find((q) => q.testIds.includes(test?.id ?? ''));

  // The revision this form was filled against. Saving is blocked if the project moves on.
  const [opened, setOpened] = useState(() => job?.scopeRevision ?? -1);
  const [title, setTitle] = useState(req?.title ?? '');
  const [description, setDescription] = useState(req?.description ?? '');
  const [category, setCategory] = useState<(typeof CATEGORY_KEYS)[number]>(req?.category ?? 'feature');
  const [status, setStatus] = useState<Requirement['status']>(req?.status ?? 'unclear');
  const [disposition, setDisposition] = useState<Requirement['disposition']>(req?.disposition ?? 'undecided');
  const [featureKey, setFeatureKey] = useState<Requirement['featureKey']>(req?.featureKey ?? null);
  const [flags, setFlags] = useState<Requirement['boundaryFlags']>(req?.boundaryFlags ?? []);
  const [conflict, setConflict] = useState(req?.conflict ?? false);
  const [evidence, setEvidence] = useState<Span[]>(req && !req.evidenceAmbiguous ? req.evidence.map(plain) : []);
  const [ack, setAck] = useState(false);
  const [amendmentConfirmedKey, setAmendmentConfirmedKey] = useState('');
  const [scopeAck, setScopeAck] = useState(false);
  const [sourceId, setSourceId] = useState('');
  const [optionId, setOptionId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [riskAck, setRiskAck] = useState(false);
  if (!job) return null;

  const moved = job.scopeRevision !== opened;
  const gone = (action.type === 'review' && !req) || ((action.type === 'resolve' || action.type === 'reopen') && !test);
  const openQuestionnaire = job.questionnaires.some((q) => q.status !== 'revoked');
  const spanValid = (e: Span) => job.state.sources.find((s) => s.id === e.sourceId)?.text.slice(e.start, e.end) === e.quote;
  const evidenceValid = evidence.every(spanValid);
  const candidateKeys = new Set((req?.evidenceCandidates ?? []).map(key));
  const pickedCandidates = evidence.filter((e) => candidateKeys.has(key(e))).length;
  const ambiguityOk = !req?.evidenceAmbiguous || (evidence.length === 0 && status !== 'confirmed') || pickedCandidates === 1;
  const clientBacked = evidence.some((e) => spanValid(e) && job.state.sources.some((s) => s.id === e.sourceId && sourceCanSupportDecision({ owner: 'client' }, s)));
  const amendmentValues: AmendmentValues = { title, description, category, featureKey, boundaryFlags: flags, conflict };
  const amendmentChanges = req ? materialRequirementChanges(req, amendmentValues) : [];
  const needsAmendment = !!req?.reviewed && amendmentChanges.length > 0;
  const amendmentKey = req ? amendmentConfirmationIdentity(job.id, job.scopeRevision, req.id, req, amendmentValues, evidence.map(plain)) : '';
  const amendmentConfirmed = amendmentConfirmedKey === amendmentKey;
  const eligible: Job['state']['sources'] = test ? eligibleDecisionSources(job, test) : [];
  const source = eligible.find((s) => s.id === sourceId);
  const option = question?.options.find((o) => o.id === optionId);
  const testState = test ? job.effectiveTestStates[test.id] ?? test.state : '';
  const risky = !!test && !!option && isUnlimitedRevisionsOption(test, option);
  const filled = !!title.trim() && !!description.trim();
  const common = !moved && !gone && (!openQuestionnaire || scopeAck);
  const ready = common && (action.type === 'review' ? !!req && filled && ack && evidenceValid && ambiguityOk && (status !== 'confirmed' || clientBacked) && (!needsAmendment || amendmentConfirmed) && (disposition !== 'included' || status === 'confirmed')
    : action.type === 'propose' ? filled && evidenceValid
    : action.type === 'reopen' ? !!test?.active && test.state === 'resolved'
    : !!test?.active && testState === 'unresolved' && !!question && !!source && !!text.trim() && source.text.includes(text) && !insufficient(text) && (question.kind === 'text' || option?.semantics === 'value') && (!risky || riskAck));

  async function submit() {
    if (!job || !ready) return;
    const expectedScopeRevision = opened;
    const body: RequestFor<'patchJob'> = action.type === 'review' ? { action: 'reviewRequirement', expectedScopeRevision, requirementId: action.id, status, disposition, evidence: evidence.map(plain), title, description, ...(req && category !== req.category ? { category } : {}), ...(needsAmendment ? { amendment: true as const } : {}), featureKey, boundaryFlags: flags, conflict }
      : action.type === 'propose' ? { action: 'proposeRequirement', expectedScopeRevision, title, description, category, featureKey, evidence: evidence.map(plain) }
      : action.type === 'reopen' ? { action: 'reopenTest', expectedScopeRevision, testId: action.id }
      : { action: 'resolveTest', expectedScopeRevision, testId: action.id, sourceId, optionId: question?.kind === 'text' ? null : optionId, text };
    if ((await project.mutate({ type: 'patchJob', body, acknowledgedScopeWarning: true })).job) ref.current?.close();
  }
  const pick = <T extends string>(label: string, value: T, set: (v: T) => void, values: readonly T[], name: (v: T) => string = (v) => v) => <label className="mt-3 block text-sm capitalize text-ink">{label}<select value={value} onChange={(e) => set(e.target.value as T)} className={field}>{values.map((v) => <option key={v} value={v}>{name(v) || 'None'}</option>)}</select></label>;
  const heading = action.type === 'review' && req?.reviewed ? 'Amend requirement' : { review: 'Review requirement', propose: 'Propose requirement', resolve: 'Resolve decision', reopen: 'Reopen decision' }[action.type];

  return <dialog ref={ref} onClose={onClose} onCancel={(event) => { if (project.busy) event.preventDefault(); }} aria-label={heading} className="br-motion-dialog m-auto max-h-[90dvh] w-[min(94vw,40rem)] overflow-y-auto overscroll-contain rounded-card bg-surface p-5 shadow-pop backdrop:bg-black/50">
    <h2 tabIndex={-1} autoFocus className="font-display text-2xl text-primary-dark">{heading}</h2>
    {project.message && <p role="alert" className="mt-2 text-sm text-status-error">{project.message}</p>}
    {moved && <div role="alert" className="mt-3 rounded-xl border border-status-warning-border bg-status-warning-surface p-3 text-sm text-status-warning">The project changed while this form was open (scope revision {opened} to {job.scopeRevision}). Check the values below against the latest project before saving.
      <button type="button" onClick={() => { setOpened(job.scopeRevision); setAck(false); setScopeAck(false); }} className="mt-1 block min-h-11 font-semibold underline">I have reviewed the changes</button></div>}
    {gone && <p role="alert" className="mt-3 text-sm text-status-error">This item is no longer in the latest project. Close this form.</p>}
    {action.type === 'propose' && action.about && <p className="mt-2 break-words text-sm text-ink-muted">Unsupported item, not included unless agreed: {action.about}</p>}
    {action.type === 'propose' && <p className="mt-2 text-xs text-ink-muted">A proposed requirement starts unreviewed, unclear and undecided.</p>}
    {(action.type === 'review' || action.type === 'propose') && <>
      <label className="mt-3 block text-sm text-ink">Title<input maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} className={field} /></label>
      <label className="mt-3 block text-sm text-ink">Description<textarea rows={3} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} className={field} /></label>
      {pick('Category', category, setCategory, CATEGORY_KEYS)}
      {pick<string>('Feature tag', featureKey ?? '', (v) => setFeatureKey((v || null) as Requirement['featureKey']), ['', ...FeatureKey.options])}
      <EvidenceSelect job={job} known={req ? [...req.evidence, ...req.evidenceCandidates] : []} candidates={candidateKeys} selected={evidence} onChange={setEvidence} />
      {!evidenceValid && <p className="mt-2 text-sm text-status-error">Remove evidence whose quotation no longer matches its source.</p>}
    </>}
    {action.type === 'review' && <>
      {req?.evidenceAmbiguous && <p className="mt-2 text-sm text-status-warning">The quotation appears more than once. Select exactly one candidate occurrence{status === 'confirmed' ? ' to confirm this requirement' : ' if you attach evidence'}.</p>}
      {pick('Status', status, setStatus, ['unclear', 'confirmed'] as const)}
      {pick('Disposition', disposition, setDisposition, ['undecided', 'included', 'excluded'] as const)}
      <fieldset className="mt-3 flex flex-wrap gap-3 text-sm capitalize text-ink"><legend className="font-semibold">Boundary flags</legend>{BOUNDARY_KEYS.map((f) => <label key={f} className="flex gap-1"><input type="checkbox" checked={flags.includes(f)} onChange={() => setFlags(flags.includes(f) ? flags.filter((x) => x !== f) : [...flags, f])} />{f.replace('_', ' ')}</label>)}</fieldset>
      <label className="mt-3 flex gap-2 text-sm text-ink"><input type="checkbox" checked={conflict} onChange={(e) => setConflict(e.target.checked)} />This requirement has a conflict</label>
      {needsAmendment && <section className="mt-4 rounded-xl border border-primary/30 bg-lavenderSoft/30 p-3">
        <h3 className="font-semibold text-primary-dark">Amend requirement — same identity preserved</h3>
        <p className="mt-1 text-xs text-ink-muted">This updates the existing requirement. Existing baselines retain their original snapshot. Relevant compiler decisions may need reassessment after recompilation.</p>
        <ul className="mt-2 space-y-1 text-sm">{amendmentChanges.map((change) => <li key={change.field}><strong>{change.field}:</strong> {JSON.stringify(change.before)} → {JSON.stringify(change.after)}</li>)}</ul>
        <label className="mt-3 flex gap-2 text-sm text-ink"><input type="checkbox" checked={amendmentConfirmed} onChange={(e) => setAmendmentConfirmedKey(e.target.checked ? amendmentKey : '')} />I confirm this revised requirement reflects the intended scope and the selected evidence supports it.</label>
        {status === 'confirmed' && !clientBacked && <p className="mt-2 text-sm text-status-warning">A confirmed client commitment requires evidence from a reviewed, client-attributed source. Human review must assess whether it supports the revised wording.</p>}
      </section>}
      <label className="mt-2 flex gap-2 text-sm text-ink"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />I have reviewed this requirement and its evidence</label>
      {status === 'confirmed' && !clientBacked && <p className="mt-2 text-sm text-status-warning">Confirming needs evidence from a reviewed, client-attributed source.</p>}
      {disposition === 'included' && status !== 'confirmed' && <p className="mt-2 text-sm text-status-warning">Only confirmed requirements can be included.</p>}
    </>}
    {action.type === 'resolve' && test && <>
      <p className="mt-2 text-sm text-ink">{question?.wording ?? test.question} (owner: {test.owner})</p>
      {testState !== 'unresolved' && <p className="text-sm text-status-warning">This decision is {testState.replace('_', ' ')}. {testState === 'submitted' ? 'Review the client response in Questions instead.' : ''}</p>}
      {!question && <p className="text-sm text-status-warning">The server has not supplied answer options for this test.</p>}
      {question?.kind === 'choice' && question.options.map((o) => <label key={o.id} className="mt-2 flex gap-2 text-sm text-ink"><input type="radio" name="option" disabled={o.semantics !== 'value'} checked={optionId === o.id} onChange={() => { setOptionId(o.id); setRiskAck(false); }} />{o.label}{o.semantics !== 'value' && ' (cannot resolve this test)'}</label>)}
      {risky && <label className="mt-3 flex gap-2 rounded-xl border border-status-warning-border bg-status-warning-surface p-3 text-sm text-status-warning"><input type="checkbox" checked={riskAck} onChange={(e) => setRiskAck(e.target.checked)} /><span>{UNLIMITED_REVISIONS_NOTICE} I understand this risk.</span></label>}
      {pick<string>('Reviewed source', sourceId, setSourceId, ['', ...eligible.map((s) => s.id)], (v) => eligible.find((s) => s.id === v)?.text.slice(0, 60) ?? 'Choose a source')}
      {!eligible.length && <p className="text-sm text-ink-muted">No reviewed source from the decision owner yet.</p>}
      {source && <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-bg p-2 font-sans text-sm">{source.text}</pre>}
      <label className="mt-3 block text-sm text-ink">Decision text, copied exactly from the source<textarea maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} className={field} /></label>
      {source && text && !source.text.includes(text) && <p className="text-sm text-status-error">This text does not appear exactly in the source.</p>}
      {text && insufficient(text) && <p className="text-sm text-status-warning">Answers like &quot;Not sure&quot; leave the decision unresolved. Quote the actual decision or keep it open.</p>}
      <Link href={`${base}?tab=sources`} className="text-sm font-semibold text-primary underline">Add clarification</Link>
    </>}
    {action.type === 'reopen' && <p className="mt-2 text-sm text-ink">Reopening &quot;{test?.question}&quot; creates a new scope revision. It may affect dependent tests, the verdict and any open questionnaire.</p>}
    {openQuestionnaire && !gone && <ScopeChangeWarning checked={scopeAck} onChange={setScopeAck} />}
    {project.busy && <p role="status" className="mt-3 text-sm text-ink-muted">A project change is in progress. Keep this dialog open until it finishes.</p>}
    <div className="mt-4 flex flex-wrap gap-3">
      <button type="button" className={button} disabled={!canWrite || !ready} onClick={submit}>{project.busy ? 'Saving...' : action.type === 'reopen' ? 'Reopen decision' : 'Save'}</button>
      <button type="button" className="min-h-11 text-sm font-semibold text-ink" disabled={project.busy} onClick={() => ref.current?.close()}>Cancel</button>
    </div>
  </dialog>;
}
