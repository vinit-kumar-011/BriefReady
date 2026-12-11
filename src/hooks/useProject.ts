'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { ApiError, request } from '@/lib/api-client';
import type { Job, RequestFor } from '@/lib/contracts/schemas';
import { classifyError } from '@/lib/dashboard/errors';
import { useCountdown } from '@/hooks/use-countdown';

export type Phase = 'loading' | 'ready' | 'unavailable' | 'unauthorized' | 'missing';
type Op = { type: 'compile'; body: RequestFor<'compile'> } | { type: 'patchJob'; body: RequestFor<'patchJob'> };
export type Result = { job: Job | null; code: string; savedSourceId?: string; retryable?: boolean };
const empty = (id: string) => ({ id, phase: 'loading' as Phase, job: null as Job | null, message: '', blocked: false });

export function useProject(id: string) {
  const [state, setState] = useState(() => empty(id));
  const [busy, setBusy] = useState(false);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const current = useRef(id);
  const seq = useRef(0);
  const lock = useRef(false);
  const wait = useCountdown(retryAt);

  // getJob only. Keeps the last snapshot on failure but blocks writes until a read succeeds.
  const load = useCallback(async (note = '') => {
    const run = ++seq.current;
    const stale = () => run !== seq.current || current.current !== id;
    if (!z.string().uuid().safeParse(id).success) return setState({ ...empty(id), phase: 'missing' });
    try {
      const job = await request('getJob', { id }, undefined);
      if (!stale()) setState({ id, phase: 'ready', job, message: note, blocked: false });
    } catch (e) {
      if (stale()) return;
      const code = e instanceof ApiError ? e.code : '';
      if (code === 'UNAUTHORIZED' || code === 'NOT_FOUND') setState({ ...empty(id), phase: code === 'NOT_FOUND' ? 'missing' : 'unauthorized' });
      else setState((s) => ({ id, phase: s.id === id && s.job ? 'ready' : 'unavailable', job: s.id === id ? s.job : null, message: classifyError(e).message, blocked: true }));
    }
  }, [id]);

  useEffect(() => {
    current.current = id;
    setRetryAt(null);
    void load();
    return () => { seq.current += 1; current.current = ''; };
  }, [id, load]);

  // One write at a time. Never replayed automatically.
  const mutate = async (op: Op): Promise<Result> => {
    const job = state.id === id ? state.job : null;
    if (!job || state.blocked || lock.current || wait > 0) return { job: null, code: 'BLOCKED' };
    if (job.questionnaires.some((q) => q.status !== 'revoked') && !window.confirm('A questionnaire exists. Changing scope may make its responses stale and impossible to accept. Continue?')) return { job: null, code: 'CANCELLED' };
    lock.current = true; setBusy(true); seq.current += 1;
    setState((s) => ({ ...s, message: '' }));
    try {
      const next = op.type === 'compile' ? await request('compile', { id }, op.body) : await request('patchJob', { id }, op.body);
      if (current.current !== id) return { job: null, code: 'LEFT' };
      seq.current += 1;
      setState({ id, phase: 'ready', job: next, message: '', blocked: false });
      return { job: next, code: '' };
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'NETWORK';
      const d = (e instanceof ApiError ? e.details ?? {} : {}) as { savedSourceId?: string; retryable?: boolean; retryAfterSeconds?: number };
      if (current.current !== id) return { job: null, code: 'LEFT' };
      const text = code === 'REVISION_CONFLICT' || code === 'INVALID_STATE' || code === 'ANALYSIS_STALE' ? 'The project changed. Review it, then try again.'
        : code === 'AI_UNAVAILABLE' ? 'Analysis is unavailable. Any saved source is kept.'
        : code === 'PAYLOAD_TOO_LARGE' ? 'The request exceeds the 65,536-byte limit. Shorten the text.'
        : classifyError(e).message;
      if (d.retryAfterSeconds) setRetryAt(Date.now() + d.retryAfterSeconds * 1000);
      if (code === 'PROTOCOL_ERROR' || code === 'UNSUPPORTED_STATE') setState((s) => ({ ...s, message: text, blocked: true }));
      else await load(text);
      return { job: null, code, savedSourceId: d.savedSourceId, retryable: d.retryable };
    } finally {
      lock.current = false; setBusy(false);
    }
  };

  const view = state.id === id ? state : empty(id);
  return { ...view, busy, wait, canWrite: !!view.job && !view.blocked && !busy && wait === 0, mutate, retry: () => void load() };
}
export type Project = ReturnType<typeof useProject>;