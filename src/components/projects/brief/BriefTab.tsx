'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, Copy, Download, Pencil, Plus, Printer, X } from 'lucide-react';
import { LIMITS } from '@/lib/contracts/protocol';
import type { Job } from '@/lib/contracts/schemas';
import type { Project } from '@/hooks/useProject';
import { VerdictBadge } from '@/components/dashboard/VerdictBadge';
import { card } from '../ProjectOverview';
import { button } from '../SourcesTab';
import { ScopeDialog, type Action } from '../ScopeDialog';
import { subtle } from '../questions/model';
import {
  DASH, SECTION_KEYS, SECTION_TITLES, buildBriefText, downloadBrief, draftNotice, questionsText, sectionText, utcStamp, verdictLabel,
  type SectionKey,
} from './BriefExport';

type Entry = Job['compile']['brief']['overview'][number];

// Printing uses the canonical saved document only: title and order come from the job, never from the edit form.
const PRINT_CSS = `
@page { margin: 16mm; }
@media print {
  body * { visibility: hidden !important; }
  .brief-print, .brief-print * { visibility: visible !important; }
  .brief-print { position: absolute !important; left: 0; top: 0; width: 100% !important; margin: 0 !important; padding: 0 !important; border: 0 !important; box-shadow: none !important; background: #fff !important; }
  .no-print { display: none !important; }
  .brief-section { break-inside: avoid-page; }
  .brief-print h1, .brief-print h2 { break-after: avoid; }
}`;

const ghost = 'inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-semibold text-primary-dark hover:bg-lavenderSoft/40 disabled:cursor-not-allowed disabled:opacity-50';
const field = 'br-field mt-1';
const linkCls = 'text-xs font-semibold text-primary underline underline-offset-2 hover:text-primary-dark';

function useCopy() {
  const [done, setDone] = useState('');
  const [fallback, setFallback] = useState<{ label: string; text: string } | null>(null);
  const copy = async (label: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setDone(label); setFallback(null); }
    catch { setDone(''); setFallback({ label, text }); }
  };
  return { done, fallback, copy, clear: () => setFallback(null) };
}

export function BriefTab({ project, base, active = true }: { project: Project; base: string; active?: boolean }) {
  const { job, phase, busy, canWrite, stale, loadedAt } = project;
  const [edit, setEdit] = useState<null | { title: string; order: SectionKey[]; base: number }>(null);
  const [dialog, setDialog] = useState<Action | null>(null);
  const [saved, setSaved] = useState(false);
  const { done, fallback, copy, clear } = useCopy();

  const href = (tab: string, focus?: string) => `${base}?tab=${tab}${focus ? `&focus=${encodeURIComponent(focus)}` : ''}`;
  // The document, outline and exports always show saved content. The edit form never changes them until saved.
  const order: SectionKey[] = job ? job.presentation.sectionOrder : SECTION_KEYS;
  const editStale = !!(edit && job && job.docRevision !== edit.base);
  const titleOk = !!edit && edit.title.trim().length > 0 && edit.title.length <= LIMITS.title;
  const orderOk = !!edit && edit.order.length === 8 && new Set(edit.order).size === 8;

  const startEdit = () => { if (job) { setSaved(false); setEdit({ title: job.title, order: [...job.presentation.sectionOrder], base: job.docRevision }); } };
  const move = (i: number, d: -1 | 1) => setEdit((e) => {
    if (!e) return e;
    const j = i + d; if (j < 0 || j >= e.order.length) return e;
    const next = [...e.order]; [next[i], next[j]] = [next[j], next[i]];
    return { ...e, order: next };
  });
  const save = async () => {
    if (!edit || !job) return;
    const t = edit.title.trim();
    const r = await project.mutate({
      type: 'patchJob',
      body: { action: 'editPresentation', expectedDocRevision: edit.base, ...(t !== job.title ? { title: t } : {}), presentation: { sectionOrder: edit.order } },
    });
    if (!r.code) { setEdit(null); setSaved(true); }
  };

  const reqs = job ? job.state.requirements : [];
  const count = (k: SectionKey) => (job ? (k === 'clientQuestions' ? job.compile.brief.clientQuestions.length : job.compile.brief[k].length) : DASH);

  return (
    <div className="min-w-0">
      {active && <style>{PRINT_CSS}</style>}

      <div role="toolbar" aria-label="Brief actions" className={`${card} no-print mb-4 flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink">
          {job?.compiledAt ? <VerdictBadge verdict={job.compile.verdict} /> : <span className="text-ink-muted">{job ? 'Not compiled yet' : `Verdict ${DASH}`}</span>}
          <span className="text-ink-muted">Document revision {job ? job.docRevision : DASH}</span>
          <span className="text-ink-muted">Computed {job ? utcStamp(job.compiledAt) : DASH}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={ghost} disabled={!job} onClick={() => job && void copy('brief', buildBriefText(job, 'text'))}><Copy size={14} aria-hidden /> Copy brief</button>
          <button type="button" className={ghost} disabled={!job} onClick={() => job && downloadBrief(job, 'markdown')}><Download size={14} aria-hidden /> Markdown</button>
          <button type="button" className={ghost} disabled={!job} onClick={() => job && downloadBrief(job, 'text')}><Download size={14} aria-hidden /> Text</button>
          <button type="button" className={ghost} disabled={!job} onClick={() => window.print()}><Printer size={14} aria-hidden /> Print / Save as PDF</button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[13rem_minmax(0,1fr)] xl:grid-cols-[13rem_minmax(0,1fr)_19rem]">
        <nav aria-label="Brief outline" className="no-print min-w-0 lg:sticky lg:top-4 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:max-h-[calc(100dvh-2rem)] lg:self-start lg:overflow-y-auto xl:row-span-1">
          <ul className="flex gap-1 overflow-x-auto rounded-card border border-line bg-surface p-2 text-sm shadow-card lg:block lg:space-y-1 lg:overflow-visible">
            {order.map((k) => (
              <li key={k} className="shrink-0">
                <a className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-ink hover:bg-lavenderSoft/50" href={`#brief-section-${k}`}>
                  <span className="whitespace-nowrap lg:whitespace-normal">{SECTION_TITLES[k]}</span>
                  <span className="text-xs text-ink-muted">{count(k)}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <article aria-label="Structured brief" className="brief-print min-w-0 rounded-card border border-line bg-surface p-5 shadow-card sm:p-8 lg:col-start-2 lg:row-start-1 lg:p-10">
          <div className="mx-auto max-w-[46rem] text-[0.95rem] leading-7 text-ink">
            <header className="mb-8 border-b border-line pb-5">
              <h1 className="break-words font-display text-3xl leading-tight text-primary-dark sm:text-4xl">{job ? job.title : DASH}</h1>
              <p className="mt-2 text-sm text-ink-muted">
                {job ? verdictLabel(job.compile.verdict) : DASH} &middot; Document revision {job ? job.docRevision : DASH} &middot; Scope revision {job ? job.scopeRevision : DASH} &middot; Computed {job ? utcStamp(job.compiledAt) : DASH}
                {stale && <strong className="text-status-warning"> &middot; Stale snapshot{loadedAt ? `, loaded ${utcStamp(loadedAt)}` : ''}</strong>}
              </p>
              <p className="mt-4 rounded-xl border border-line bg-lavenderSoft/40 px-4 py-3 text-sm text-ink">
                {job ? job.compiledAt ? draftNotice(job.compile.verdict) : <>Your project brief isn&apos;t ready yet. Add client source material in <Link prefetch={false} className="font-semibold text-primary underline" href={href('sources')}>Sources</Link>, then analyze it before reviewing the draft.</> : phase === 'loading' ? 'Loading the brief...' : 'The brief is unavailable until the project loads. Nothing has been invented in its place.'}
              </p>
              {job && (job.compile.blockers.length > 0 || job.compile.warnings.length > 0) && (
                <ul className="mt-4 space-y-1 text-sm">
                  {job.compile.blockers.map((d) => <li key={`b-${d.id}`} className="break-words"><strong className="text-verdict-failed">Blocker:</strong> {d.message}</li>)}
                  {job.compile.warnings.map((d) => <li key={`w-${d.id}`} className="break-words"><strong className="text-verdict-warning">Warning:</strong> {d.message}</li>)}
                </ul>
              )}
            </header>

            {order.map((key) => {
              const entries: Entry[] = job && key !== 'clientQuestions' ? job.compile.brief[key] : [];
              const questions = job && key === 'clientQuestions' ? job.compile.brief.clientQuestions : [];
              const n = key === 'clientQuestions' ? questions.length : entries.length;
              return (
                <section key={key} id={`brief-section-${key}`} className="brief-section mb-9 scroll-mt-6" aria-labelledby={`h-${key}`}>
                  <div className="flex items-center justify-between gap-3 border-b border-line pb-1">
                    <h2 id={`h-${key}`} className="font-display text-2xl text-primary-dark">{SECTION_TITLES[key]}</h2>
                    <button type="button" className={`${subtle} no-print`} disabled={!job} onClick={() => job && void copy(SECTION_TITLES[key], sectionText(job, key, 'text'))} aria-label={`Copy ${SECTION_TITLES[key]}`}>Copy</button>
                  </div>
                  {key === 'pending' && <p className="mt-2 text-xs text-ink-muted">Not agreed. These decisions are still open.</p>}
                  {key === 'exclusions' && <p className="mt-2 text-xs text-ink-muted">Explicitly outside the agreed scope.</p>}
                  {!job ? (
                    <p className="mt-3 text-sm text-ink-muted">{DASH}</p>
                  ) : n === 0 ? (
                    <p className="mt-3 text-sm text-ink-muted">{key === 'pending' ? 'No pending decisions recorded yet.' : 'No entries recorded.'}</p>
                  ) : key === 'clientQuestions' ? (
                    <ol className="mt-3 list-decimal space-y-3 pl-6">
                      {questions.map((q) => (
                        <li key={q.id} className="break-words">
                          {q.wording}
                          {q.kind === 'choice' && q.options.length > 0 && <span className="block text-xs text-ink-muted">Options: {q.options.map((o) => o.label).join(' / ')}</span>}
                          <span className="no-print"><Link prefetch={false} className={`${linkCls} ml-2`} href={href('questions', q.testIds[0])}>Open in Questions</Link></span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <ul className="mt-3 list-disc space-y-3 pl-6">
                      {entries.map((e) => {
                        const req = e.requirementId ? reqs.find((r) => r.id === e.requirementId) : undefined;
                        return (
                          <li key={e.id} className="break-words">
                            {key === 'pending' && <span className="mr-2 rounded-full bg-status-warning-surface px-2 py-0.5 text-xs font-semibold text-status-warning">Pending</span>}
                            {key === 'exclusions' && <span className="mr-2 rounded-full bg-lavenderSoft px-2 py-0.5 text-xs font-semibold text-primary-dark">Out of scope</span>}
                            {e.text}
                            <span className="no-print ml-2 inline-flex flex-wrap gap-x-3">
                              {e.requirementId && <Link prefetch={false} className={linkCls} href={href('compile', e.requirementId)}>Requirement</Link>}
                              {req && req.evidence.length > 0 && <Link prefetch={false} className={linkCls} href={href('sources', req.evidence[0].sourceId)}>Evidence</Link>}
                              {e.testId && <Link prefetch={false} className={linkCls} href={href('compile', e.testId)}>Resolve decision</Link>}
                              {req && <button type="button" className={linkCls} disabled={!canWrite} onClick={() => setDialog({ type: 'review', id: req.id })}><Pencil size={11} className="mr-0.5 inline" aria-hidden />Review / edit</button>}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              );
            })}
            <p className="mt-8 border-t border-line pt-3 text-xs text-ink-muted">This brief summarises recorded scope decisions. It is not a contract or legal agreement.</p>
          </div>
        </article>

        <aside className="no-print min-w-0 space-y-4 lg:col-start-2 lg:row-start-2 xl:sticky xl:top-4 xl:col-start-3 xl:row-start-1 xl:self-start" aria-label="Editing and client communication">
          <section className={card}>
            <h2 className="font-display text-xl text-primary-dark">Edit brief</h2>
            {!edit ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={`${button} inline-flex items-center gap-1.5`} disabled={!canWrite} onClick={startEdit}><Pencil size={14} aria-hidden /> Edit title and order</button>
                <button type="button" className={ghost} disabled={!canWrite} onClick={() => setDialog({ type: 'propose' })}><Plus size={14} aria-hidden /> Propose requirement</button>
              </div>
            ) : (
              <div className="mt-3">
                <label className="block text-xs font-semibold text-ink" htmlFor="brief-title">Project title ({edit.title.length}/{LIMITS.title})</label>
                <input id="brief-title" className={field} value={edit.title} maxLength={LIMITS.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} aria-invalid={!titleOk} />
                {!titleOk && <p role="alert" className="mt-1 text-xs text-verdict-failed">Enter a title of 1 to {LIMITS.title} characters.</p>}
                <p className="mt-3 text-xs font-semibold text-ink">Section order</p>
                <ol className="mt-1 space-y-1">
                  {edit.order.map((k, i) => (
                    <li key={k} className="flex items-center justify-between gap-2 rounded-xl border border-line px-2 py-1 text-sm text-ink">
                      <span className="min-w-0 break-words">{i + 1}. {SECTION_TITLES[k]}</span>
                      <span className="flex shrink-0 gap-1">
                        <button type="button" className={ghost} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${SECTION_TITLES[k]} up`}><ArrowUp size={14} aria-hidden /></button>
                        <button type="button" className={ghost} disabled={i === edit.order.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${SECTION_TITLES[k]} down`}><ArrowDown size={14} aria-hidden /></button>
                      </span>
                    </li>
                  ))}
                </ol>
                {editStale && job && (
                  <p role="alert" className="mt-2 rounded-xl border border-status-warning-border bg-status-warning-surface p-3 text-xs text-status-warning">
                    The saved document changed (now revision {job.docRevision}, titled &quot;{job.title}&quot;) after you started editing. Your input is kept. Review the saved document, then{' '}
                    <button type="button" className="font-semibold underline" onClick={() => setEdit({ ...edit, base: job.docRevision })}>apply my edits to the latest revision</button>.
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={button} disabled={!canWrite || editStale || !titleOk || !orderOk} onClick={() => void save()}>{busy ? 'Saving...' : 'Save'}</button>
                  <button type="button" className={ghost} disabled={busy} onClick={() => setEdit(null)}><X size={14} aria-hidden /> Cancel</button>
                </div>
                <p className="mt-2 text-xs text-ink-muted">Title and order are presentation-only and do not change scope. The document, outline, copy, downloads and printing show saved content only.</p>
              </div>
            )}
            {saved && !edit && !project.message && <p role="status" className="mt-2 text-xs text-verdict-compiled">Saved.</p>}
            {job && <p className="mt-3 text-xs text-ink-muted">Unresolved decisions are resolved in <Link prefetch={false} className="font-semibold text-primary underline" href={href('questions')}>Questions</Link>. Requirements and evidence are reviewed in <Link prefetch={false} className="font-semibold text-primary underline" href={href('compile')}>Compile</Link>.</p>}
          </section>

          <section className={card}>
            <h2 className="font-display text-xl text-primary-dark">Client communication</h2>
            <p className="mt-1 text-xs text-ink-muted">Canonical text only. Nothing here is generated or sent for you.</p>
            <h3 className="mt-3 text-xs font-semibold text-ink">Safe reply</h3>
            {job && job.compile.brief.safeReply ? (
              <pre className="mt-1 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-bg p-3 font-sans text-sm text-ink select-text">{job.compile.brief.safeReply}</pre>
            ) : (
              <p className="mt-1 text-sm text-ink-muted">{job ? 'No safe reply recorded.' : DASH}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={ghost} disabled={!job || !job.compile.brief.safeReply} onClick={() => job && void copy('safe reply', job.compile.brief.safeReply)}><Copy size={14} aria-hidden /> Copy reply</button>
              <button type="button" className={ghost} disabled={!job || job.compile.brief.clientQuestions.length === 0} onClick={() => job && void copy('client questions', questionsText(job))}><Copy size={14} aria-hidden /> Copy questions</button>
            </div>
            <div aria-live="polite" className="mt-2 text-xs text-verdict-compiled">{done && `Copied ${done}.`}</div>
            {fallback && (
              <div className="mt-2">
                <label className="block text-xs font-semibold text-status-warning" htmlFor="copy-fallback">Clipboard unavailable. Select and copy this {fallback.label} manually.</label>
                <textarea id="copy-fallback" readOnly rows={6} className={field} value={fallback.text} onFocus={(e) => e.currentTarget.select()} />
                <button type="button" className={`${ghost} mt-1`} onClick={clear}>Close</button>
              </div>
            )}
          </section>
        </aside>
      </div>

      {dialog && <ScopeDialog project={project} action={dialog} base={base} onClose={() => setDialog(null)} />}
    </div>
  );
}

export default BriefTab;
