import 'server-only';
import { ERROR_STATUS } from '@/lib/contracts/protocol';

export type ErrorCode = keyof typeof ERROR_STATUS;

/** Extra safe fields allowed by the Failure schema. Never put secrets, SQL or model text here. */
export type ErrorExtras = {
  currentScopeRevision?: number;
  currentDocRevision?: number;
  savedSourceId?: string;
  retryable?: boolean;
  retryAfterSeconds?: number;
  fieldErrors?: Record<string, string[]>;
};

const DEFAULT_MESSAGES: Record<ErrorCode, string> = {
  VALIDATION_ERROR: 'The request is not valid.',
  UNAUTHORIZED: 'Please sign in again.',
  NOT_FOUND: 'This item is not available.',
  REVISION_CONFLICT: 'The project changed. Refresh before retrying.',
  STALE_RESPONSE: 'This response no longer matches the current project. You can dismiss it or publish new questions.',
  ALREADY_SUBMITTED: 'These answers were already sent. Thank you!',
  LINK_EXISTS: 'A question link is already active. Revoke it before publishing a new one.',
  INVALID_STATE: 'This action is not allowed in the current state. Refresh and try again.',
  PAYLOAD_TOO_LARGE: 'The request is too large.',
  RATE_LIMITED: 'Too many requests. Please wait and try again.',
  AI_UNAVAILABLE: 'Analysis is unavailable right now. Your text is saved; try again later.',
  SOURCE_SAVE_FAILED: 'The text could not be saved. Refresh before retrying.',
  ANALYSIS_STALE: 'The project changed during analysis. Refresh before retrying.',
  UNSUPPORTED_STATE: 'This project uses data this version cannot read.',
  TEMPORARY_UNAVAILABLE: 'The service is temporarily unavailable. Please try again.',
  INTERNAL: 'Something went wrong. Refresh to check whether your change was saved.',
};

/** The only error type handlers should throw on purpose. Mapped to the canonical envelope by route(). */
export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message?: string,
    public extras: ErrorExtras = {},
  ) {
    super(message ?? DEFAULT_MESSAGES[code]);
  }
}

export const fail = (code: ErrorCode, message?: string, extras?: ErrorExtras): never => {
  throw new AppError(code, message, extras);
};

const KNOWN_SQL_CODES: ErrorCode[] = [
  'NOT_FOUND',
  'REVISION_CONFLICT',
  'VALIDATION_ERROR',
  'LINK_EXISTS',
  'ALREADY_SUBMITTED',
  'INVALID_STATE',
  'STALE_RESPONSE',
];

/**
 * Turns a Supabase {error} from an RPC or query into an AppError.
 * SQL functions raise exceptions whose message is exactly one of our codes.
 */
export function fromDbError(error: { message?: string; code?: string; details?: string } | null): AppError {
  const msg = error?.message ?? '';
  const detail = `${msg} ${error?.details ?? ''}`;
  const exact = KNOWN_SQL_CODES.find((c) => msg === c || msg.startsWith(`${c}`));
  if (exact) return new AppError(exact);
  if (error?.code === '23505') {
    // unique_violation: one_nonrevoked_questionnaire or responses.questionnaire_id
    if (msg.includes('one_nonrevoked_questionnaire')) return new AppError('LINK_EXISTS');
    if (msg.includes('responses_questionnaire_id_key')) return new AppError('ALREADY_SUBMITTED');
    if (detail.includes('scope_baselines_job_version_key') || detail.includes('scope_baselines_job_revisions_key')) return new AppError('INVALID_STATE');
  }
  // Network failure, timeout, or anything unknown: the write MAY have committed. Client must refetch.
  if (!error?.code || /fetch failed|network|timeout/i.test(msg)) {
    return new AppError('TEMPORARY_UNAVAILABLE', undefined, { retryable: true });
  }
  return new AppError('INTERNAL');
}
