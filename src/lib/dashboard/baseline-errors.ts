import { ApiError } from '@/lib/api-client';
import type { BaselineSummary } from '@/lib/contracts/schemas';

export type BaselineReadOperation = 'list' | 'compare';
export type BaselineRecovery = 'retry' | 'sign-in' | 'refresh-project' | 'refresh-history';

export interface BaselineErrorPresentation {
  message: string;
  recovery: BaselineRecovery;
  retryAfterSeconds?: number;
}

const copy = {
  list: {
    retry: 'Unable to load baseline history. Please try again.',
    auth: 'Your session has expired. Sign in again to view baseline history.',
    missing: 'Baseline history for this project is unavailable.',
    conflict: 'The project has changed. Refresh it before continuing with baseline history.',
    rateLimited: 'Baseline history is temporarily rate-limited. Please wait before trying again.',
  },
  compare: {
    retry: 'Unable to load this comparison. Try again to view the changes.',
    auth: 'Your session has expired. Sign in again to view this comparison.',
    missing: 'This baseline is no longer available. Refresh history and select an available baseline.',
    conflict: 'The project has changed. Refresh it before comparing again.',
    rateLimited: 'Comparison is temporarily rate-limited. Please wait before trying again.',
  },
} as const;

function retryAfter(error: ApiError): number | undefined {
  if (typeof error.details !== 'object' || error.details === null || Array.isArray(error.details)) return undefined;
  const value = (error.details as Record<string, unknown>).retryAfterSeconds;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.ceil(value) : undefined;
}

/** Maps typed failures to safe operation-specific UI copy; never renders backend message text. */
export function presentBaselineReadError(operation: BaselineReadOperation, error: unknown): BaselineErrorPresentation {
  const messages = copy[operation];
  if (error instanceof ApiError) {
    if (error.code === 'UNAUTHORIZED') return { message: messages.auth, recovery: 'sign-in' };
    if (error.code === 'NOT_FOUND') return { message: messages.missing, recovery: operation === 'list' ? 'refresh-project' : 'refresh-history' };
    if (error.code === 'REVISION_CONFLICT' || error.code === 'ANALYSIS_STALE' || error.code === 'STALE_RESPONSE') {
      return { message: messages.conflict, recovery: 'refresh-project' };
    }
    if (error.code === 'RATE_LIMITED') {
      const seconds = retryAfter(error);
      return { message: messages.rateLimited, recovery: 'retry', ...(seconds ? { retryAfterSeconds: seconds } : {}) };
    }
  }
  return { message: messages.retry, recovery: 'retry' };
}

export type BaselineReconciliation = { kind: 'unavailable' } | { kind: 'found'; baseline: BaselineSummary } | { kind: 'confirmed-absent' };

/** A failed read cannot establish absence; keep an ambiguous write locked until a successful reconciliation. */
export function reconcileBaselineHistory(rows: BaselineSummary[] | null, scopeRevision: number, docRevision: number): BaselineReconciliation {
  if (rows === null) return { kind: 'unavailable' };
  const baseline = rows.find(item => item.scopeRevision === scopeRevision && item.docRevision === docRevision);
  return baseline ? { kind: 'found', baseline } : { kind: 'confirmed-absent' };
}

/** Safe create-failure copy. Unknown outcomes must be reconciled, never replayed automatically. */
export function presentBaselineCreateError(code: string): { message: string; ambiguous: boolean } {
  switch (code) {
    case 'UNAUTHORIZED':
      return { message: 'Your session has expired. Sign in again before saving a baseline.', ambiguous: false };
    case 'NOT_FOUND':
      return { message: 'This project is unavailable. Refresh the project before continuing.', ambiguous: false };
    case 'REVISION_CONFLICT':
    case 'INVALID_STATE':
      return { message: 'The project or baseline state changed. Refresh and review the current state before preparing another baseline.', ambiguous: false };
    case 'VALIDATION_ERROR':
      return { message: 'The baseline request was rejected. Check the label and current project state.', ambiguous: false };
    case 'PAYLOAD_TOO_LARGE':
      return { message: 'The baseline request is too large. Review the project content before continuing.', ambiguous: false };
    case 'BLOCKED':
      return { message: 'This project is not ready for a baseline request. Refresh the project before continuing.', ambiguous: false };
    case 'RATE_LIMITED':
      return { message: 'The save request was rate-limited. Wait before trying again, and check baseline history first.', ambiguous: true };
    default:
      return { message: "We couldn't confirm whether the baseline was saved. Refresh baseline history before deciding whether to try again.", ambiguous: true };
  }
}
