'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BOUNDARY_KEYS, CATEGORY_KEYS } from '@/lib/contracts/protocol';
import { FeatureKey, type Job, type RequestFor } from '@/lib/contracts/schemas';
import type { Project } from '@/hooks/useProject';
import { button } from './SourcesTab';

export type Action = { type: 'review'; id: string } | { type: 'propose'; about?: string } | { type: 'resolve' | 'reopen'; id: string };
type Span = { sourceId: string; quote: string; start: number; end: number };
type Requirement = Job['state']['requirements'][number];
const field = 'mt-1 w-full rounded-xl border border-line bg-surface p-3 text-sm text-ink';
const key = (e: Span) => `${e.sourceId}:${e.start}:${e.end}`;
// Contract evidence only: candidate-only fields such as mode are dropped.
const plain = ({ sourceId, quote, start, end }: Span): Span => ({ sourceId, quote, start, end });

function EvidenceSelect({ job, known, selected, onChange }: { job: Job; known: Span[]; selected: Span[]; onChange: (s: Span[]) => void }) {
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
        <span className="break-words">{valid && s ? <>{s.text.slice(Math.max(0, e.start - 40), e.start)}<mark className="bg-accent">{e.quote}</mark>{s.text.slice(e.end, e.end + 40)}<span className="block text-xs text-ink-muted">{s.speaker}, {s.reviewed ? 'reviewed' : 'not reviewed'}, position {e.start}</span></> : 'Quotation does not match its source.'}</span>
      </label>;
    })}
    <select aria-label="Source to quote from" value={sourceId} onChange={(e) => setSourceId(e.target.value)} className={field}>
      <option value="">Quote from a source…</option>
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
  const [sourceId, setSourceId] = useState('');
  const [optionId, setOptionId] = useState<string | null>(null);
  const [text, setText] = useState('');
  if (!job) return null;

  const clientBacked = evidence.some((e) => job.state.sources.some((s) => s.id === e.sourceId && s.reviewed && s.speaker === 'client'));
  const eligible = job.state.sources.filter((s) => s.reviewed && s.speaker === (test?.owner === 'freelancer' ? 'freelancer' : 'client'));
  const source = eligible.find((s) => s.id === sourceId);
  const filled = !!title.trim() && !!description.trim();
  const ready = action.type === 'review' ? !!req && filled && ack && (status !== 'confirmed' || clientBacked) && (disposition !== 'included' || status === 'confirmed')
    : action.type === 'propose' ? filled
    : action.type === 'reopen' ? !!test?.active && test.state === 'resolved'
    : !!test?.active && !!question && !!source && !!text.trim() && source.text.includes(text) && (question.kind === 'text' || question.options.some((o) => o.id === optionId && o.semantics === 'value'));

  async function submit() {
    if (!job || !ready) return;
    const expectedScopeRevision = job.scopeRevision;
    const body: RequestFor<'patchJob'> = action.type === 'review' ? { action: 'reviewRequirement', expectedScopeRevision, requirementId: action.id, status, disposition, evidence, title, description, featureKey, boundaryFlags: flags, conflict }
      : action.type === 'propose' ? { action: 'proposeRequirement', expectedScopeRevision, title, description, category, featureKey, evidence }
      : action.type === 'reopen' ? { action: 'reopenTest', expectedScopeRevision, testId: action.id }
      : { action: 'resolveTest', expectedScopeRevision, testId: action.id, sourceId, optionId: question?.kind === 'text' ? null : optionId, text };
    if ((await project.mutate({ type: 'patchJob', body })).job) onClose();
  }
  const pick = <T extends string>(label: string, value: T, set: (v: T) => void, values: readonly T[], name: (v: T) => string = (v) => v) => <label className="mt-3 block text-sm capitalize text-ink">{label}<select value={value} onChange={(e) => set(e.target.value as T)} className={field}>{values.map((v) => <option key={v} value={v}>{name(v) || 'None'}</option>)}</select></label>;
  const heading = { review: 'Review requirement', propose: 'Propose requirement', resolve: 'Resolve decision', reopen: 'Reopen decision' }[action.type];

  return <dialog ref={ref} onClose={onClose} aria-label={heading} className="m-auto max-h-[90vh] w-[min(94vw,40rem)] overflow-y-auto rounded-card bg-surface p-5 shadow-pop backdrop:bg-black/50">
    <h2 className="font-display text-2xl text-primary-dark">{heading}</h2>
    {project.message && <p role="alert" className="mt-2 text-sm text-red-700">{project.message}</p>}
    {action.type === 'propose' && action.about && <p className="mt-2 break-words text-sm text-ink-muted">Unsupported item, not included unless agreed: {action.about}</p>}
    {(action.type === 'review' || action.type === 'propose') && <>
      <label className="mt-3 block text-sm text-ink">Title<input maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} className={field} /></label>
      <label className="mt-3 block text-sm text-ink">Description<textarea rows={3} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} className={field} /></label>
      {action.type === 'propose' && pick('Category', category, setCategory, CATEGORY_KEYS)}
      {pick<string>('Feature tag', featureKey ?? '', (v) => setFeatureKey((v || null) as Requirement['featureKey']), ['', ...FeatureKey.options])}
      <EvidenceSelect job={job} known={req ? [...req.evidence, ...req.evidenceCandidates] : []} selected={evidence} onChange={setEvidence} />
    </>}
    {action.type === 'review' && <>
      {pick('Status', status, setStatus, ['unclear', 'confirmed'] as const)}
      {pick('Disposition', disposition, setDisposition, ['undecided', 'included', 'excluded'] as const)}
      <fieldset className="mt-3 flex flex-wrap gap-3 text-sm capitalize text-ink"><legend className="font-semibold">Boundary flags</legend>{BOUNDARY_KEYS.map((f) => <label key={f} className="flex gap-1"><input type="checkbox" checked={flags.includes(f)} onChange={() => setFlags(flags.includes(f) ? flags.filter((x) => x !== f) : [...flags, f])} />{f.replace('_', ' ')}</label>)}</fieldset>
      <label className="mt-3 flex gap-2 text-sm text-ink"><input type="checkbox" checked={conflict} onChange={(e) => setConflict(e.target.checked)} />This requirement has a conflict</label>
      <label className="mt-2 flex gap-2 text-sm text-ink"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />I have reviewed this requirement and its evidence</label>
      {status === 'confirmed' && !clientBacked && <p className="mt-2 text-sm text-amber-700">Confirming needs evidence from a reviewed, client-attributed source.</p>}
      {disposition === 'included' && status !== 'confirmed' && <p className="mt-2 text-sm text-amber-700">Only confirmed requirements can be included.</p>}
    </>}
    {action.type === 'resolve' && test && <>
      <p className="mt-2 text-sm text-ink">{question?.wording ?? test.question} (owner: {test.owner})</p>
      {!question && <p className="text-sm text-amber-700">The server has not supplied answer options for this test.</p>}
      {question?.kind === 'choice' && question.options.map((o) => <label key={o.id} className="mt-2 flex gap-2 text-sm text-ink"><input type="radio" name="option" disabled={o.semantics !== 'value'} checked={optionId === o.id} onChange={() => setOptionId(o.id)} />{o.label}{o.semantics !== 'value' && ' (cannot resolve this test)'}</label>)}
      {pick<string>('Reviewed source', sourceId, setSourceId, ['', ...eligible.map((s) => s.id)], (v) => eligible.find((s) => s.id === v)?.text.slice(0, 60) ?? 'Choose a source')}
      {source && <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-bg p-2 font-sans text-sm">{source.text}</pre>}
      <label className="mt-3 block text-sm text-ink">Decision text, copied exactly from the source<textarea maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} className={field} /></label>
      {source && text && !source.text.includes(text) && <p className="text-sm text-red-700">This text does not appear exactly in the source.</p>}
      <Link href={`${base}?tab=sources`} className="text-sm font-semibold text-primary underline">Add clarification</Link>
    </>}
    {action.type === 'reopen' && <p className="mt-2 text-sm text-ink">Reopening “{test?.question}” may affect dependent tests, the verdict and questionnaire validity.</p>}
    <div className="mt-4 flex gap-3">
      <button type="button" className={button} disabled={!canWrite || !ready} onClick={submit}>{project.busy ? 'Saving…' : action.type === 'reopen' ? 'Reopen decision' : 'Save'}</button>
      <button type="button" className="min-h-11 text-sm font-semibold text-ink" onClick={onClose}>Cancel</button>
    </div>
  </dialog>;
}