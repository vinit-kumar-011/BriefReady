import 'server-only';
import { randomUUID } from 'node:crypto';
import { NextResponse, connection } from 'next/server';
import { z, ZodError } from 'zod';
import {
  CONTRACT_VERSION,
  ERROR_STATUS,
  LIMITS,
  ROUTES,
  SUCCESS_STATUS,
  type Operation,
} from '@/lib/contracts/protocol';
import { RequestSchemas, ResultSchemas, type RequestFor, type ResultFor } from '@/lib/contracts/schemas';
import { AppError } from './errors';
import { requireOwnerId } from './auth';

const API_HEADERS: Record<string, string> = { 'Cache-Control': 'no-store' };
const PUBLIC_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
};

const isPublic = (op: Operation) => op === 'getQuestionnaire' || op === 'submitQuestionnaire';

// ---------- response builders ----------

function success<K extends Operation>(op: K, data: ResultFor<K>): Response {
  return NextResponse.json(
    { ok: true, contractVersion: CONTRACT_VERSION, data },
    { status: SUCCESS_STATUS[op], headers: isPublic(op) ? PUBLIC_HEADERS : API_HEADERS },
  );
}

function failure(op: Operation, err: AppError): Response {
  const headers: Record<string, string> = { ...(isPublic(op) ? PUBLIC_HEADERS : API_HEADERS) };
  if (err.code === 'RATE_LIMITED') {
    headers['Retry-After'] = String(err.extras.retryAfterSeconds ?? 60);
  }
  // Public errors never carry owner/source metadata.
  const extras = isPublic(op)
    ? {
        ...(err.extras.retryAfterSeconds !== undefined ? { retryAfterSeconds: err.extras.retryAfterSeconds } : {}),
        ...(err.extras.fieldErrors ? { fieldErrors: err.extras.fieldErrors } : {}),
      }
    : err.extras;
  return NextResponse.json(
    { ok: false, contractVersion: CONTRACT_VERSION, error: { code: err.code, message: err.message, ...extras } },
    { status: ERROR_STATUS[err.code], headers },
  );
}

/** Zod issues -> { "answers.0.text": ["..."] } (dot-separated JSON paths, as the contract requires). */
export function fieldErrorsFrom(error: ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.join('.') : '_root';
    (out[key] ??= []).push(issue.message);
  }
  return out;
}

// ---------- request guards ----------

function guardContractVersion(req: Request) {
  if (req.headers.get('X-BriefReady-Contract') !== CONTRACT_VERSION) {
    throw new AppError('VALIDATION_ERROR', `Missing or wrong X-BriefReady-Contract header (expected ${CONTRACT_VERSION}).`);
  }
}

function guardMutation(req: Request) {
  const appUrl = process.env.APP_URL;
  if (!appUrl) throw new AppError('TEMPORARY_UNAVAILABLE');
  const expected = new URL(appUrl).origin;
  if (req.headers.get('Origin') !== expected) {
    throw new AppError('VALIDATION_ERROR', 'Request origin is not allowed.');
  }
  const type = req.headers.get('Content-Type') ?? '';
  if (!type.toLowerCase().startsWith('application/json')) {
    throw new AppError('VALIDATION_ERROR', 'Content-Type must be application/json.');
  }
}

/** Reads at most LIMITS.bodyBytes UTF-8 bytes, BEFORE any JSON parse, model call or write. */
export async function readBoundedJson(req: Request, maxBytes: number = LIMITS.bodyBytes): Promise<unknown> {
  const contentLength = req.headers.get('Content-Length');
  const declared = contentLength === null ? 0 : Number(contentLength);
  if (Number.isFinite(declared) && declared > maxBytes) throw new AppError('PAYLOAD_TOO_LARGE');
  if (!req.body) throw new AppError('VALIDATION_ERROR', 'Request body is required.');

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new AppError('PAYLOAD_TOO_LARGE');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new AppError('VALIDATION_ERROR', 'Body is not valid JSON.');
  }
}

const UuidParam = z.string().uuid();
/** Invalid path ids look exactly like a missing job: generic 404. */
export function parseJobId(raw: string | undefined): string {
  const parsed = UuidParam.safeParse(raw);
  if (!parsed.success) throw new AppError('NOT_FOUND');
  return parsed.data;
}

// ---------- the one wrapper every route uses ----------

export type HandlerContext<K extends Operation> = {
  req: Request;
  params: Record<string, string>;
  body: RequestFor<K>;
  /** Verified Auth user id. Empty string on public routes. */
  ownerId: string;
};

type NextCtx = { params: Promise<Record<string, string>> };

/**
 * route('getJob', async ({ params }) => ...) builds a Next.js handler that:
 * 1 checks the contract header, 2 checks Origin + JSON type on POST/PATCH,
 * 3 owner routes: verifies the signed-in user; public routes: runs `before` (token format + rate limits),
 *   both BEFORE reading the body,
 * 4 reads a bounded body and validates RequestSchemas[op],
 * 5 runs the service, 6 validates ResultSchemas[op], 7 returns the canonical envelope.
 */
export function route<K extends Operation>(
  op: K,
  handler: (ctx: HandlerContext<K>) => Promise<ResultFor<K>>,
  options: { before?: (req: Request, params: Record<string, string>, ownerId: string) => Promise<void>; beforeParse?: (raw: unknown) => void; maxBodyBytes?: number } = {},
) {
  return async (req: Request, nextCtx: NextCtx): Promise<Response> => {
    // Never cache or prerender API responses (Cache Components mode): wait for a real request first.
    await connection();
    const correlationId = randomUUID();
    try {
      const [method] = ROUTES[op];
      const params = (await nextCtx?.params) ?? {};
      guardContractVersion(req);
      if (method !== 'GET') guardMutation(req);
      // Every operation except the two public ones needs a signed-in owner.
      const ownerId = isPublic(op) ? '' : await requireOwnerId();
      if (options.before) await options.before(req, params, ownerId);

      const raw = method === 'GET' ? undefined : await readBoundedJson(req, options.maxBodyBytes ?? LIMITS.bodyBytes);
      if (options.beforeParse) options.beforeParse(raw);
      const parsed = RequestSchemas[op].safeParse(raw);
      if (!parsed.success) {
        throw new AppError('VALIDATION_ERROR', undefined, { fieldErrors: fieldErrorsFrom(parsed.error) });
      }

      const data = await handler({ req, params, body: parsed.data as RequestFor<K>, ownerId });

      const checked = ResultSchemas[op].safeParse(data);
      if (!checked.success) {
        console.error('[briefready] result schema mismatch', { op, correlationId, issues: checked.error.issues.length });
        throw new AppError('INTERNAL');
      }
      return success(op, checked.data as ResultFor<K>);
    } catch (e) {
      if (e instanceof AppError) return failure(op, e);
      // Unknown error: log only a correlation id and the error class, never request content.
      console.error('[briefready] unexpected error', { op, correlationId, kind: (e as Error)?.name });
      return failure(op, new AppError('INTERNAL'));
    }
  };
}
