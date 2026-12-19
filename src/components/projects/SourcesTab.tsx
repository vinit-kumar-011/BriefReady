'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LIMITS } from '@/lib/contracts/protocol';
import type { Project } from '@/hooks/useProject';
import { formatAbsolute } from '@/lib/dashboard/format';
import { card } from './ProjectOverview';
import { ConversationImport } from './ConversationImport';

export const button = 'min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50';
const field = 'br-field mt-2 focus:outline-none focus:ring-2 focus:ring-focus-ring';

export function SourcesTab({ project, base, focus }: { project: Project; base: string; focus?: string | null }) {
  const { job, canWrite, busy, wait, mutate } = project;
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState('');
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [speaker, setSpeaker] = useState<'client' | 'freelancer' | 'unknown'>('unknown');
  const [attest, setAttest] = useState(false);
  const [noRetry, setNoRetry] = useState('');
  const original = job?.state.sources.find((s) => s.kind === 'original');
  const source = job?.state.sources.find((s) => s.id === picked) ?? original ?? job?.state.sources[0];
  const compileSource = job?.state.sources.find((s) => s.id === picked && s.speaker === 'client');
  const focusExists = !!job?.state.sources.some((s) => s.id === focus);
  const [previousFocus, setPreviousFocus] = useState({ value: focus, exists: focusExists });
  if (focus !== previousFocus.value || focusExists !== previousFocus.exists) {
    setPreviousFocus({ value: focus, exists: focusExists });
    if (focus && focusExists && (focus !== previousFocus.value || !previousFocus.exists)) setPicked(focus);
  }

  async function analyze(body: { text: string } | { sourceId: string }) {
    if (!job || ('sourceId' in body && !compileSource)) return;
    const result = await mutate({ type: 'compile', body: { ...body, expectedScopeRevision: job.scopeRevision } });
    if (result.savedSourceId) { setPicked(result.savedSourceId); if (result.retryable === false) setNoRetry(result.savedSourceId); }
    if (result.job) router.push(`${base}?tab=compile`);
  }
  async function clarify() {
    if (!job || !attest) return;
    const known = new Set(job.state.sources.map((s) => s.id));
    const result = await mutate({ type: 'patchJob', body: { action: 'appendClarification', expectedScopeRevision: job.scopeRevision, text: note, speaker, attest: true } });
    if (!result.job) return;
    setPicked(result.job.state.sources.find((s) => !known.has(s.id))?.id ?? '');
    setNote(''); setAttest(false); setSpeaker('unknown'); dialog.current?.close();
  }

  return <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
    <section className={card}>
      <h2 className="font-display text-xl text-primary-dark">Source library ({job ? job.state.sources.length : '—'})</h2>
      <ul className="mt-3 space-y-2">
        {job?.state.sources.map((s) => <li key={s.id} data-focus-id={s.id}><button type="button" onClick={() => setPicked(s.id)} aria-pressed={s.id === source?.id} className={`w-full rounded-xl border p-3 text-left text-sm ${s.id === source?.id ? 'border-primary bg-lavenderSoft' : 'border-line'}`}>
          <span className="block font-semibold capitalize text-ink">{s.kind === 'original' ? 'Original request' : 'Clarification'}</span>
          <span className="block text-xs text-ink-muted">Speaker: {s.speaker}, {s.reviewed ? 'reviewed' : 'not reviewed'}</span>
          <span className="block text-xs text-ink-muted">{formatAbsolute(s.createdAt)}</span>
        </button></li>)}
      </ul>
      {!job?.state.sources.length && <p className="text-sm text-ink-muted">{job ? 'Start with your client’s requirements. Paste a conversation or upload screenshots to begin; source material is the evidence used to review scope.' : 'Sources are unavailable until the project loads.'}</p>}
      <button type="button" className={`${button} mt-4`} disabled={!canWrite} onClick={() => dialog.current?.showModal()}>Add clarification</button>
    </section>

    <section className={`${card} min-w-0`}>
      {!original && <div className="mb-5">
        <label htmlFor="original" className="font-display text-2xl text-primary-dark">Start with what your client said.</label>
        <p className="mt-1 text-sm text-ink-muted">Remove passwords and personal details you don’t need. The text is saved first, then analyzed for you to verify.</p>
        <textarea id="original" rows={10} maxLength={LIMITS.source} value={text} onChange={(e) => setText(e.target.value)} className={field} />
        <p className="text-xs text-ink-muted">{text.length} / {LIMITS.source}</p>
        <button type="button" aria-describedby="analyze-requirements-help" className={`${button} mt-2`} disabled={!canWrite || !text.trim()} onClick={() => analyze({ text })}>{busy ? 'Analyzing requirements…' : 'Analyze requirements'}</button>
        <p id="analyze-requirements-help" className="mt-1 text-xs text-ink-muted">Save text first; analysis is available when you can write and have entered source material.</p>
      </div>}
      <h2 className="font-display text-xl text-primary-dark">Original text</h2>
      {source ? <>
        <pre className="mt-3 max-h-[32rem] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-bg p-4 font-sans text-sm text-ink">{source.text}</pre>
        <button type="button" className={`${button} mt-3`} disabled={!canWrite || noRetry === source.id || source.speaker !== 'client' || picked !== source.id} onClick={() => source.speaker === 'client' && picked === source.id && analyze({ sourceId: source.id })}>{busy ? 'Analyzing requirements…' : 'Analyze this source'}</button>
        {noRetry === source.id && <p className="mt-2 text-sm text-ink-muted">The server marked this analysis as not retryable.</p>}
      </> : <p className="mt-3 text-sm text-ink-muted">{job ? 'Saved text will appear here.' : '—'}</p>}
      {source && <p className="mt-2 text-xs text-ink-muted">Selected speaker: {source.speaker}. Only an explicitly selected client-attributed source can be compiled.</p>}
      <button type="button" className={`${button} mt-2`} disabled={!canWrite || !compileSource} onClick={() => compileSource && analyze({ sourceId: compileSource.id })}>Compile selected client source</button>
      {wait > 0 && <p className="mt-2 text-sm text-status-warning">Try again in {wait}s.</p>}
    </section>
    <ConversationImport project={project} />

    <dialog ref={dialog} aria-labelledby="clarify-title" className="m-auto max-h-[90dvh] w-[min(92vw,32rem)] overflow-y-auto overscroll-contain rounded-card bg-surface p-5 shadow-pop backdrop:bg-black/50">
      <h2 id="clarify-title" className="font-display text-xl text-primary-dark">Add clarification</h2>
      {project.message && <p role="alert" className="mt-2 text-sm text-status-error">{project.message}</p>}
      <textarea aria-label="Clarification text" autoFocus rows={6} maxLength={LIMITS.source} value={note} onChange={(e) => setNote(e.target.value)} className={field} />
      <p className="text-xs text-ink-muted">{note.length} / {LIMITS.source}</p>
      <label className="mt-3 block text-sm text-ink">Who said this?
        <select value={speaker} onChange={(e) => setSpeaker(e.target.value as typeof speaker)} className={field}><option value="unknown">Unknown</option><option value="client">Client</option><option value="freelancer">Freelancer</option></select>
      </label>
      <label className="mt-3 flex gap-2 text-sm text-ink"><input type="checkbox" checked={attest} onChange={(e) => setAttest(e.target.checked)} />I confirm this text and speaker are accurate.</label>
      <div className="mt-4 flex gap-3">
        <button type="button" className={button} disabled={!canWrite || !attest || !note.trim()} onClick={clarify}>Save clarification</button>
        <button type="button" className="min-h-11 text-sm font-semibold text-ink" onClick={() => dialog.current?.close()}>Cancel</button>
      </div>
    </dialog>
  </div>;
}
