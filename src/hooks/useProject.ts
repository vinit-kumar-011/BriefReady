'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { ApiError, request } from '@/lib/api-client';
import type { Job, RequestFor } from '@/lib/contracts/schemas';
import { classifyError } from '@/lib/dashboard/errors';
import { useCountdown } from '@/hooks/use-countdown';

export type Phase = 'loading' | 'ready' | 'unavailable' | 'unauthorized' | 'missing';
export type Op = (
  | { type: 'compile'; body: RequestFor<'compile'> }
  | { type: 'patchJob'; body: RequestFor<'patchJob'> }
  | { type: 'publish'; body: RequestFor<'publish'> }
  | { type: 'review'; body: RequestFor<'review'> }
  | { type: 'revoke'; body: RequestFor<'revoke'> }
) & { acknowledgedScopeWarning?: boolean };
export type Result = { job: Job | null; code: string; savedSourceId?: string; retryable?: boolean; published?: { questionnaireId: string; url: string } };
type View = { id: string; phase: Phase; job: Job | null; message: string; blocked: boolean; stale: boolean; loadedAt: string | null };

export const SCOPE_WARNING = 'A client questionnaire is open. Changing the scope makes its answers stale, and stale answers cannot be accepted. The questionnaire is not revoked automatically. Continue?';
const empty = (id: string): View => ({ id, phase: 'loading', job: null, message: '', blocked: false, stale: false, loadedAt: null });
// Rejected before anything changed: keep the snapshot, no reload needed.
const REJECTED = new Set(['VALIDATION_ERROR', 'PAYLOAD_TOO_LARGE', 'RATE_LIMITED']);
// Known outcome, but the project may have moved on: reload, writes stay allowed after.
const SETTLED = new Set(['REVISION_CONFLICT', 'STALE_RESPONSE', 'ALREADY_SUBMITTED', 'LINK_EXISTS', 'INVALID_STATE', 'ANALYSIS_STALE', 'AI_UNAVAILABLE', 'SOURCE_SAVE_FAILED', 'NOT_FOUND', 'UNAUTHORIZED']);
const DEFAULT_COOLDOWN_SECONDS = 10;
// Never let an older snapshot replace a newer one.
const older = (prev: Job, next: Job) => prev.id === next.id && (next.scopeRevision < prev.scopeRevision || (next.scopeRevision === prev.scopeRevision && next.docRevision < prev.docRevision));
// Non-JSON write replies cannot establish whether a mutation committed.

function describe(code: string, e: unknown) {
  switch (code) {
    case 'REVISION_CONFLICT': case 'INVALID_STATE': case 'ANALYSIS_STALE': return 'The project changed. Review the latest version, then try again.';
    case 'STALE_RESPONSE': return 'This response is stale: the scope changed after its questionnaire was published, so it cannot be accepted.';
    case 'LINK_EXISTS': return 'A questionnaire is already open for this project. Revoke it before publishing another.';
    case 'AI_UNAVAILABLE': return 'Analysis is unavailable. Any saved source is kept.';
    case 'PAYLOAD_TOO_LARGE': return 'The request exceeds the 65,536-byte limit. Shorten the text.';
    case 'ROUTE_UNAVAILABLE': return e instanceof Error ? e.message : 'The API is unavailable.';
    default: return classifyError(e).message;
  }
}

async function send(id: string, op: Op): Promise<{ job: Job; published?: { questionnaireId: string; url: string } }> {
  switch (op.type) {
    case 'compile': return { job: await request('compile', { id }, op.body) };
    case 'patchJob': return { job: await request('patchJob', { id }, op.body) };
    case 'publish': { const r = await request('publish', { id }, op.body); return { job: r.job, published: { questionnaireId: r.questionnaireId, url: r.url } }; }
    case 'review': return { job: await request('review', { id }, op.body) };
    case 'revoke': return { job: await request('revoke', { id }, op.body) };
  }
}

export function useProject(id: string) {
  const [state, setState] = useState<View>(() => empty(id));
  const [busy, setBusy] = useState(false);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const current = useRef(id);   // the project this hook currently serves; '' after unmount
  const epoch = useRef(0);       // distinguish remounts and route changes, including A -> B -> A
  const seq = useRef(0);        // every read and write takes a number
  const applied = useRef(0);    // newest number whose result reached the screen, or that invalidated older reads
  const lock = useRef(false);   // one write at a time
  const coolUntil = useRef(0);  // reads and writes both wait for a server-requested cooldown
  const live = useRef<View>(state);
  const wait = useCountdown(retryAt);
  const view = state.id === id ? state : empty(id);
  useEffect(() => { live.current = view; });

  const cool = (e: unknown) => {
    let s: number | undefined;
    if (e instanceof ApiError) {
      const d = e.details as { retryAfterSeconds?: number } | null;
      s = typeof d?.retryAfterSeconds === 'number' ? d.retryAfterSeconds : e.code === 'RATE_LIMITED' ? DEFAULT_COOLDOWN_SECONDS : undefined;
    }
    if (s && s > 0) { coolUntil.current = Date.now() + s * 1000; setRetryAt(coolUntil.current); }
  };

  // getJob only. A failed read keeps the last snapshot, marks it stale and blocks writes until a read succeeds.
  // force skips only the in-flight-write check; the cooldown always applies to reads.
  const load = useCallback(async (note = '', force = false): Promise<boolean> => {
    if (!z.string().uuid().safeParse(id).success) { setState({ ...empty(id), phase: 'missing' }); return false; }
    if (Date.now() < coolUntil.current || (!force && lock.current)) return false;
    const generation = epoch.current;
    const run = ++seq.current;
    try {
      const job = await request('getJob', { id }, undefined);
      if (current.current !== id || generation !== epoch.current || run !== seq.current || run < applied.current) return false;
      applied.current = run;
      setState((s) => (s.id === id && s.job && older(s.job, job) ? s : { id, phase: 'ready', job, message: note, blocked: false, stale: false, loadedAt: new Date().toISOString() }));
      return true;
    } catch (e) {
      if (current.current !== id || generation !== epoch.current || run !== seq.current || run < applied.current) return false;
      applied.current = run;
      const code = e instanceof ApiError ? e.code : '';
      if (code === 'UNAUTHORIZED' || code === 'NOT_FOUND') { applied.current = run; setState({ ...empty(id), phase: code === 'NOT_FOUND' ? 'missing' : 'unauthorized' }); return false; }
      cool(e);
      // ROUTE_UNAVAILABLE and PROTOCOL_ERROR are not NOT_FOUND: the project is not declared missing.
      const text = [note, describe(code, e)].filter(Boolean).join(' ');
      setState((s) => {
        const mine = s.id === id ? s : empty(id);
        return { ...mine, phase: mine.job ? 'ready' : 'unavailable', message: text, blocked: true, stale: !!mine.job };
      });
      return false;
    }
  }, [id]);

  useEffect(() => {
    current.current = id;
    epoch.current++;
    applied.current = ++seq.current;
    lock.current = false;
    setBusy(false);
    coolUntil.current = 0;
    setRetryAt(null);
    void load('', true);
    return () => { current.current = ''; epoch.current++; applied.current = ++seq.current; };
  }, [id, load]);

  // When a cooldown ends while writes are blocked, reconcile with a read. Reads are safe to repeat; writes never are.
  const prevWait = useRef(0);
  useEffect(() => {
    if (prevWait.current > 0 && wait === 0 && live.current.blocked && !lock.current) void load('', false);
    prevWait.current = wait;
  }, [wait, load]);

  // One write at a time. Never replayed automatically, never re-sent with a newer revision.
  const mutate = async (op: Op): Promise<Result> => {
    const now = live.current;
    const job = now.id === id ? now.job : null;
    if (!job || now.blocked || now.stale || lock.current || Date.now() < coolUntil.current) return { job: null, code: 'BLOCKED' };
    const scoped = op.type === 'compile' || (op.type === 'patchJob' && op.body.action !== 'editPresentation');
    if (scoped && !op.acknowledgedScopeWarning && job.questionnaires.some((q) => q.status !== 'revoked') && !window.confirm(SCOPE_WARNING)) return { job: null, code: 'CANCELLED' };
    const generation = epoch.current;
    lock.current = true; setBusy(true);
    // Invalidate every read that started before this write: none of them may reach the screen any more.
    applied.current = ++seq.current;
    setState((s) => (s.id === id ? { ...s, message: '' } : s));
    try {
      const out = await send(id, op);
      if (current.current !== id || generation !== epoch.current) return { job: null, code: 'LEFT' };
      applied.current = ++seq.current; // any read still in flight is now older than this
      setState({ id, phase: 'ready', job: out.job, message: '', blocked: false, stale: false, loadedAt: new Date().toISOString() });
      return { job: out.job, code: '', published: out.published };
    } catch (e) {
      if (current.current !== id || generation !== epoch.current) return { job: null, code: 'LEFT' };
      cool(e);
      const code = e instanceof ApiError ? e.code : 'NETWORK';
      const d = (e instanceof ApiError ? e.details ?? {} : {}) as { savedSourceId?: string; retryable?: boolean };
      const text = describe(code, e);
      if (REJECTED.has(code)) setState((s) => (s.id === id ? { ...s, message: text } : s));
      else if (code === 'PROTOCOL_ERROR' || code === 'UNSUPPORTED_STATE') setState((s) => (s.id === id ? { ...s, message: `${text} The outcome is unknown. Refresh before making changes.`, blocked: true } : s));
      else if (SETTLED.has(code)) {
        setState((s) => (s.id === id ? { ...s, blocked: true, message: text } : s));
        await load(text, true);
      }
      else {
        // Ambiguous: the write may or may not have happened. Block until a fresh read reconciles.
        setState((s) => (s.id === id ? { ...s, blocked: true, message: `${text} The outcome is unknown. Refresh and check the project before trying again.` } : s));
        await load(`${text} The outcome was unknown, so the project was reloaded. Check it before trying again.`, true);
      }
      return { job: null, code, savedSourceId: d.savedSourceId, retryable: d.retryable };
    } finally {
      if (generation === epoch.current && current.current === id) { lock.current = false; setBusy(false); }
    }
  };

  return { ...view, busy, wait, canWrite: !!view.job && !view.blocked && !view.stale && !busy && wait === 0, mutate, retry: () => void load() };
}
export type Project = ReturnType<typeof useProject>;
