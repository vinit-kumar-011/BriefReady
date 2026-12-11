import { ApiError } from '@/lib/api-client';
import { CONTRACT_VERSION } from '@/lib/contracts/protocol';

export type DashboardErrorKind =
  | 'unauthorized'
  | 'rate_limited'
  | 'protocol'
  | 'validation'
  | 'unavailable'
  | 'network'
  | 'unknown';

export interface DashboardError {
  kind: DashboardErrorKind;
  title: string;
  message: string;
  retryAfterSeconds?: number;
  fieldErrors?: Record<string, string[]>;
}

interface ErrorDetails {
  retryAfterSeconds?: number;
  fieldErrors?: Record<string, string[]>;
}

// ApiError.details is the server's error object for failures (unknown to the type system).
function readDetails(details: unknown): ErrorDetails {
  if (typeof details !== 'object' || details === null || Array.isArray(details)) return {};
  const raw = details as Record<string, unknown>;
  const out: ErrorDetails = {};
  if (typeof raw.retryAfterSeconds === 'number' && raw.retryAfterSeconds > 0) {
    out.retryAfterSeconds = Math.ceil(raw.retryAfterSeconds);
  }
  if (typeof raw.fieldErrors === 'object' && raw.fieldErrors !== null) {
    const fields: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(raw.fieldErrors as Record<string, unknown>)) {
      if (Array.isArray(value)) fields[key] = value.filter((v): v is string => typeof v === 'string');
    }
    out.fieldErrors = fields;
  }
  return out;
}

// Branches on error codes, never on server message text.
export function classifyError(err: unknown): DashboardError {
  if (err instanceof ApiError) {
    const details = readDetails(err.details);
    switch (err.code) {
      case 'UNAUTHORIZED':
        return {
          kind: 'unauthorized',
          title: 'Your session has ended',
          message: 'Sign in again to see your jobs.',
        };
      case 'RATE_LIMITED':
        return {
          kind: 'rate_limited',
          title: 'Too many requests',
          message: 'Please wait a moment before trying again.',
          retryAfterSeconds: details.retryAfterSeconds,
        };
      case 'PROTOCOL_ERROR':
        return {
          kind: 'protocol',
          title: 'Contract mismatch',
          message: `The server's response does not match contract v${CONTRACT_VERSION}, so the dashboard will not display it. Ask the backend owner to check the API version.`,
        };
      case 'VALIDATION_ERROR':
        return {
          kind: 'validation',
          title: 'Request rejected',
          message: 'The server rejected this request. Check the details and try again.',
          fieldErrors: details.fieldErrors,
        };
      case 'TEMPORARY_UNAVAILABLE':
      case 'UNSUPPORTED_STATE':
      case 'SOURCE_SAVE_FAILED':
      case 'AI_UNAVAILABLE':
      case 'INTERNAL':
        return {
          kind: 'unavailable',
          title: 'Service temporarily unavailable',
          message: 'Nothing was changed. Try again in a moment.',
          retryAfterSeconds: details.retryAfterSeconds,
        };
      default:
        return {
          kind: 'unknown',
          title: 'Something went wrong',
          message: 'The request did not complete. Try again.',
        };
    }
  }
  if (err instanceof Error && err.name === 'ZodError') {
    return {
      kind: 'validation',
      title: 'Check your input',
      message: 'That value is not valid.',
    };
  }
  if (err instanceof TypeError) {
    return {
      kind: 'network',
      title: "Can't reach the server",
      message: 'Check your connection and try again.',
    };
  }
  return {
    kind: 'unknown',
    title: 'Something went wrong',
    message: 'The request did not complete. Try again.',
  };
}
