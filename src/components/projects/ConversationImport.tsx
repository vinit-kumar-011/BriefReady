'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import type { Project } from '@/hooks/useProject';
import { TranscriptDraft } from '@/lib/contracts/schemas';
import { canImportTranscriptDraft, validateConversationDimensions, validateConversationImage } from '@/lib/conversation-image';
import { card } from './ProjectOverview';
import { button } from './SourcesTab';

type Segment = { id: string; speaker: 'client' | 'freelancer' | 'unknown'; text: string; uncertain: boolean };

export function ConversationImport({ project }: { project: Project }) {
  const { job, canWrite, busy, mutate } = project;
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [error, setError] = useState('');
  const [consent, setConsent] = useState(false);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [notices, setNotices] = useState<string[]>([]);
  const [attest, setAttest] = useState(false);
  const [message, setMessage] = useState('');
  const requestId = useRef(0);
  const draftRevision = useRef<number | null>(null);
  const draftJobId = useRef<string | null>(null);
  const change = (next: Segment[]) => { setSegments(next); setAttest(false); };
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => () => { requestId.current++; }, []);
  const activeJob = useRef(job?.id);
  useEffect(() => {
    if (activeJob.current === job?.id) return;
    activeJob.current = job?.id;
    requestId.current++;
    setFile(null); setUrl(''); setDimensions(null); setConsent(false); setSegments([]); setNotices([]); setAttest(false); draftRevision.current = null; draftJobId.current = null;
  }, [job?.id]);

  async function select(next: File | undefined) {
    requestId.current++;
    const run = requestId.current;
    setError(''); setMessage(''); setConsent(false); setSegments([]); setNotices([]); setAttest(false); draftRevision.current = null; draftJobId.current = null;
    setFile(null); setUrl(''); setDimensions(null);
    if (!next) return;
    const invalid = validateConversationImage(next);
    if (invalid) return setError(invalid);
    const objectUrl = URL.createObjectURL(next);
    const image = new window.Image();
    image.onload = () => {
      if (requestId.current !== run) { URL.revokeObjectURL(objectUrl); return; }
      const dimensionsError = validateConversationDimensions(image.naturalWidth, image.naturalHeight);
      if (dimensionsError) { URL.revokeObjectURL(objectUrl); setError(dimensionsError); return; }
      setFile(next); setUrl(objectUrl); setDimensions({ width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => { URL.revokeObjectURL(objectUrl); if (requestId.current === run) setError('This image could not be read.'); };
    image.src = objectUrl;
  }
  async function extract() {
    if (!file || !job || !consent) return;
    const run = requestId.current;
    setMessage('');
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (run !== requestId.current) return;
      let binary = ''; for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      const { request } = await import('@/lib/api-client');
      const draft = await request('extractConversation', { id: job.id }, { expectedScopeRevision: job.scopeRevision, mimeType: file.type as 'image/jpeg' | 'image/png', imageBase64: btoa(binary), consent: true });
      if (run !== requestId.current || project.job?.id !== job.id) return;
      const parsed = TranscriptDraft.safeParse(draft);
      if (!parsed.success) { setMessage('The transcript could not be safely reviewed. Try again with a clearer image.'); return; }
      draftRevision.current = parsed.data.scopeRevision;
      draftJobId.current = job.id;
      setSegments(parsed.data.segments.map((part) => ({ ...part, id: crypto.randomUUID() })));
      setNotices(parsed.data.notices); setAttest(false);
    } catch { if (run === requestId.current) setMessage('Extraction did not complete. Refresh the project before retrying if the outcome is unclear.'); }
  }
  async function save() {
    const revision = draftRevision.current;
    if (!job || !canImportTranscriptDraft({ draftJobId: draftJobId.current, activeJobId: job.id, draftRevision: revision, currentRevision: job.scopeRevision, attested: attest }) || revision === null) return;
    const parsed = TranscriptDraft.shape.segments.safeParse(segments.map(({ speaker, text }) => ({ speaker, text, uncertain: false })));
    if (!parsed.success || segments.length < 1 || segments.length > 12) { setMessage('Keep 1–12 valid transcript segments; no text will be truncated.'); return; }
    const result = await mutate({ type: 'importConversation', body: { expectedScopeRevision: revision, segments: segments.map(({ speaker, text }) => ({ speaker, text })), attest: true } });
    if (result.job && result.importedSourceIds?.length) { setMessage(`Imported ${result.importedSourceIds.length} reviewed source${result.importedSourceIds.length === 1 ? '' : 's'}. Select an eligible client source in the library to compile.`); setSegments([]); setAttest(false); draftRevision.current = null; draftJobId.current = null; }
    else if (result.code) setMessage(project.message || 'Import was not confirmed. Refresh the project and inspect saved sources before trying again.');
  }
  function update(index: number, patch: Partial<Segment>) { change(segments.map((s, i) => i === index ? { ...s, ...patch } : s)); }
  return <section className={`${card} min-w-0`} aria-labelledby="conversation-title">
    <h2 id="conversation-title" className="font-display text-xl text-primary-dark">Import a conversation screenshot</h2>
    <p className="mt-1 text-sm text-ink-muted">Choose one JPEG or PNG. The image stays in this browser until you explicitly request extraction; it is not saved as a project source.</p>
    <label htmlFor="conversation-image" className="mt-3 block text-sm font-semibold text-ink">Choose a screenshot</label>
    <input ref={input} id="conversation-image" type="file" accept="image/jpeg,image/png" aria-invalid={!!error || undefined} aria-describedby={error ? 'conversation-image-help conversation-image-error' : 'conversation-image-help'} className="mt-1 block max-w-full text-base text-ink file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-lavenderSoft file:px-3 file:font-semibold file:text-primary-dark" onChange={(e) => void select(e.target.files?.[0])} />
    <p id="conversation-image-help" className="mt-1 text-xs text-ink-muted">JPEG or PNG only. The image is checked in this browser before extraction.</p>
    {url && dimensions && <Image src={url} width={dimensions.width} height={dimensions.height} unoptimized alt="Selected conversation screenshot preview" className="mt-3 max-h-72 max-w-full rounded-xl object-contain" />}
    {error && <p id="conversation-image-error" role="alert" className="mt-2 text-sm text-status-error">{error}</p>}
    {file && <>
      <label className="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>I authorize sending this screenshot to the configured AI provider for transcription. Avoid sharing sensitive content; provider processing and retention are governed by its terms and cannot be controlled by this app.</span></label>
      <button type="button" className={`${button} mt-3`} disabled={!consent || !canWrite || busy} onClick={() => void extract()}>{busy ? 'Working…' : 'Extract transcript'}</button>
    </>}
    {notices.length > 0 && <aside className="mt-3 rounded-xl bg-bg p-3 text-sm" aria-label="Extraction notices"><strong>Review notices</strong><ul className="list-disc pl-5">{notices.map((n, i) => <li key={`${i}-${n}`}>{n}</li>)}</ul></aside>}
    {segments.length > 0 && <div className="mt-4 space-y-4"><h3 className="font-semibold">Review and edit every segment</h3>{segments.map((s, i) => <fieldset key={s.id} className="rounded-xl border border-line p-3"><legend className="px-1 text-sm font-semibold">Segment {i + 1}{s.uncertain ? ' · uncertain' : ''}</legend><label className="text-sm">Speaker<select className="br-field ml-2 w-auto min-w-32" value={s.speaker} onChange={(e) => update(i, { speaker: e.target.value as Segment['speaker'] })}><option value="unknown">Unknown</option><option value="client">Client</option><option value="freelancer">Freelancer</option></select></label><textarea aria-label={`Transcript segment ${i + 1}`} maxLength={2000} rows={3} className="br-field mt-2" value={s.text} onChange={(e) => update(i, { text: e.target.value })} /><p className="text-xs text-ink-muted">{s.text.length} / 2000</p><div className="mt-2 flex flex-wrap gap-2"><button className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 py-2 text-sm transition-colors hover:bg-lavenderSoft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60" type="button" aria-label={`Move segment ${i + 1} up`} disabled={i === 0} onClick={() => { const a = [...segments]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; change(a); }}>Move up</button><button className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 py-2 text-sm transition-colors hover:bg-lavenderSoft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60" type="button" aria-label={`Move segment ${i + 1} down`} disabled={i === segments.length - 1} onClick={() => { const a = [...segments]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; change(a); }}>Move down</button><button className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 py-2 text-sm transition-colors hover:bg-lavenderSoft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60" type="button" aria-label={`Split segment ${i + 1}`} disabled={segments.length >= 12} onClick={() => { const mid = Math.floor(s.text.length / 2); if (!mid || mid === s.text.length) return; const a = [...segments]; a.splice(i, 1, { ...s, id: crypto.randomUUID(), text: s.text.slice(0, mid) }, { ...s, id: crypto.randomUUID(), text: s.text.slice(mid) }); change(a); }}>Split</button><button className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 py-2 text-sm transition-colors hover:bg-lavenderSoft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60" type="button" aria-label={`Merge segment ${i + 1} with the next segment`} disabled={i === segments.length - 1} onClick={() => { if (i >= segments.length - 1) return; const a = [...segments]; a.splice(i, 2, { ...s, speaker: s.speaker === a[i + 1].speaker ? s.speaker : 'unknown', uncertain: s.uncertain || a[i + 1].uncertain, text: `${s.text} ${a[i + 1].text}` }); change(a); }}>Merge with next</button><button className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 py-2 text-sm transition-colors hover:bg-lavenderSoft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60" type="button" aria-label={`Delete segment ${i + 1}`} disabled={segments.length <= 1} onClick={() => change(segments.filter((_, j) => j !== i))}>Delete</button></div></fieldset>)}<label className="flex gap-2 text-sm"><input type="checkbox" checked={attest} onChange={(e) => setAttest(e.target.checked)} />I reviewed these words, speaker labels, and uncertainties and confirm this transcript is accurate.</label><p className="text-sm text-ink-muted">Import adds reviewed conversation sources. It does not confirm requirements or change scope.</p><button type="button" className={button} disabled={!canWrite || busy || !attest || segments.length < 1 || segments.length > 12} onClick={() => void save()}>Import reviewed transcript</button></div>}
    {message && <p role="status" className="mt-3 text-sm text-ink-muted">{message}</p>}
  </section>;
}
