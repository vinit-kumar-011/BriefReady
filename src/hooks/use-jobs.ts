'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { request } from '@/lib/api-client';
import type { ResultFor } from '@/lib/contracts/schemas';
import { classifyError, type DashboardError } from '@/lib/dashboard/errors';

export type JobSummary = ResultFor<'listJobs'>[number];

interface JobsState {
  jobs: JobSummary[] | null;
  error: DashboardError | null;
  loading: boolean;
  loadedAt: number | null;
  retryAt: number | null;
}

// Loads the owner's jobs through the shared typed client (listJobs only).
// Refresh is a manual re-fetch of the same call; nothing here triggers AI analysis.
export function useJobs() {
  const [state, setState] = useState<JobsState>({
    jobs: null,
    error: null,
    loading: true,
    loadedAt: null,
    retryAt: null,
  });
  const latest = useRef(0);

  const load = useCallback(async () => {
    const id = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const jobs = await request('listJobs', {}, undefined);
      if (id !== latest.current) return; // a newer request (or unmount) superseded this one
      setState({ jobs, error: null, loading: false, loadedAt: Date.now(), retryAt: null });
    } catch (err) {
      if (id !== latest.current) return;
      const error = classifyError(err);
      const signedOut = error.kind === 'unauthorized';
      setState((s) => ({
        // 401: clear owned cached state.
        jobs: signedOut ? null : s.jobs,
        error,
        loading: false,
        loadedAt: signedOut ? null : s.loadedAt,
        retryAt: error.retryAfterSeconds ? Date.now() + error.retryAfterSeconds * 1000 : null,
      }));
    }
  }, []);

  useEffect(() => {
    const id = ++latest.current;
    request('listJobs', {}, undefined).then((jobs) => {
      if (id === latest.current) setState({ jobs, error: null, loading: false, loadedAt: Date.now(), retryAt: null });
    }).catch((err: unknown) => {
      if (id !== latest.current) return;
      const error = classifyError(err);
      const signedOut = error.kind === 'unauthorized';
      setState((s) => ({ jobs: signedOut ? null : s.jobs, error, loading: false, loadedAt: signedOut ? null : s.loadedAt, retryAt: error.retryAfterSeconds ? Date.now() + error.retryAfterSeconds * 1000 : null }));
    });
    return () => { latest.current += 1; };
  }, []);

  return { ...state, refresh: load };
}
