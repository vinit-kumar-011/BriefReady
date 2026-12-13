import 'server-only';
import { STATE_VERSION } from '@/lib/contracts/protocol';
import { JobState, type State } from '@/lib/contracts/schemas';
import { assertState } from '@/lib/contracts/invariants';
import { admin } from '@/lib/supabase/admin';
import type { Database, Json } from '@/types/database';
import { AppError, fromDbError } from './errors';

type Tables = Database['public']['Tables'];
export type JobRow = Tables['jobs']['Row'];
export type QuestionnaireRow = Tables['questionnaires']['Row'];
export type ResponseRow = Tables['responses']['Row'];
export type EventRow = Tables['events']['Row'];

export type JobSnapshot = {
  job: JobRow;
  questionnaires: QuestionnaireRow[];
  responses: ResponseRow[];
  events: EventRow[];
};

const asJson = (v: unknown) => v as Json;

// ---------- state parsing (every read and every write goes through this) ----------

/** Parses persisted JSONB state. Unknown version or broken state -> 503 UNSUPPORTED_STATE, never "repaired". */
export function parseState(jobId: string, raw: unknown): State {
  const version = (raw as { version?: unknown } | null)?.version;
  if (version !== STATE_VERSION) throw new AppError('UNSUPPORTED_STATE');
  const parsed = JobState.safeParse(raw);
  if (!parsed.success) throw new AppError('UNSUPPORTED_STATE');
  try {
    assertState(jobId, parsed.data);
  } catch {
    throw new AppError('UNSUPPORTED_STATE');
  }
  return parsed.data;
}

// ---------- owned reads (ALWAYS filter by verified owner id) ----------

export async function loadOwnedJobRow(ownerId: string, jobId: string): Promise<JobRow> {
  const { data, error } = await admin
    .from('jobs')
    .select('*')
    .eq('id', jobId)
    .eq('owner_id', ownerId)
    .maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new AppError('NOT_FOUND'); // missing and not-yours look identical
  return data;
}

async function loadChildren(jobId: string) {
  const [qs, ev] = await Promise.all([
    admin.from('questionnaires').select('*').eq('job_id', jobId),
    admin.from('events').select('*').eq('job_id', jobId),
  ]);
  if (qs.error) throw fromDbError(qs.error);
  if (ev.error) throw fromDbError(ev.error);
  const ids = (qs.data ?? []).map((q) => q.id);
  let responses: ResponseRow[] = [];
  if (ids.length) {
    const rs = await admin.from('responses').select('*').in('questionnaire_id', ids);
    if (rs.error) throw fromDbError(rs.error);
    responses = rs.data ?? [];
  }
  return { questionnaires: qs.data ?? [], responses, events: ev.data ?? [] };
}

const fingerprint = (job: JobRow, responses: ResponseRow[], questionnaires: QuestionnaireRow[]) =>
  JSON.stringify([
    job.scope_revision,
    job.doc_revision,
    questionnaires.map((q) => [q.id, q.revoked_at]).sort(),
    responses.map((r) => [r.id, r.review_state]).sort(),
  ]);

/**
 * Loads one owned job plus its questionnaires, responses and events as a coherent snapshot.
 * If anything changed while reading, it refetches once; still changing -> 503 TEMPORARY_UNAVAILABLE.
 */
export async function loadOwnedSnapshot(ownerId: string, jobId: string): Promise<JobSnapshot> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const job = await loadOwnedJobRow(ownerId, jobId);
    const children = await loadChildren(jobId);
    const again = await loadOwnedJobRow(ownerId, jobId);
    const recheck = await loadChildren(jobId);
    if (
      fingerprint(job, children.responses, children.questionnaires) ===
      fingerprint(again, recheck.responses, recheck.questionnaires)
    ) {
      return { job: again, ...recheck };
    }
  }
  throw new AppError('TEMPORARY_UNAVAILABLE', undefined, { retryable: true });
}

/** For dashboard list: all owned jobs + their questionnaires/responses (no events, no tokens). */
export async function loadOwnedJobsForList(ownerId: string) {
  const { data: jobs, error } = await admin
    .from('jobs')
    .select('*')
    .eq('owner_id', ownerId)
    .order('updated_at', { ascending: false })
    .order('id', { ascending: false });
  if (error) throw fromDbError(error);
  const jobIds = (jobs ?? []).map((j) => j.id);
  if (!jobIds.length) return { jobs: [] as JobRow[], questionnaires: [] as QuestionnaireRow[], responses: [] as ResponseRow[] };

  const qs = await admin.from('questionnaires').select('*').in('job_id', jobIds);
  if (qs.error) throw fromDbError(qs.error);
  const qIds = (qs.data ?? []).map((q) => q.id);
  let responses: ResponseRow[] = [];
  if (qIds.length) {
    const rs = await admin.from('responses').select('*').in('questionnaire_id', qIds);
    if (rs.error) throw fromDbError(rs.error);
    responses = rs.data ?? [];
  }
  return { jobs: jobs ?? [], questionnaires: qs.data ?? [], responses };
}

/** Adds currentScopeRevision/currentDocRevision to a 409 for an OWNED job (never for public routes). */
async function withCurrentRevisions(err: AppError, ownerId: string, jobId: string): Promise<AppError> {
  if (err.code !== 'REVISION_CONFLICT') return err;
  const { data } = await admin
    .from('jobs')
    .select('scope_revision, doc_revision')
    .eq('id', jobId)
    .eq('owner_id', ownerId)
    .maybeSingle();
  if (data) {
    err.extras = { ...err.extras, currentScopeRevision: data.scope_revision, currentDocRevision: data.doc_revision };
  }
  return err;
}

export async function revisionConflict(ownerId: string, jobId: string): Promise<never> {
  throw await withCurrentRevisions(new AppError('REVISION_CONFLICT'), ownerId, jobId);
}

// ---------- RPC adapters (the ONLY way application data is written) ----------

export async function rpcCreateJob(ownerId: string, jobId: string, title: string, initialState: State) {
  const { data, error } = await admin.rpc('br_create_job', {
    p_owner_id: ownerId,
    p_job_id: jobId,
    p_title: title,
    p_initial_state: asJson(initialState),
  });
  if (error) throw fromDbError(error);
  return data;
}

/** For Prateek's compile + PATCH scope commands. Returns the new (or unchanged) scope revision. */
export async function rpcApplyScope(args: {
  ownerId: string;
  jobId: string;
  expectedScopeRevision: number;
  nextState: State;
  eventType: 'source_added' | 'analysis_applied' | 'scope_updated';
  summary: string;
  compiled: boolean;
}): Promise<number> {
  const { data, error } = await admin.rpc('br_apply_scope', {
    p_owner_id: args.ownerId,
    p_job_id: args.jobId,
    p_expected_scope_revision: args.expectedScopeRevision,
    p_next_state: asJson(args.nextState),
    p_event_type: args.eventType,
    p_summary: args.summary,
    p_compiled: args.compiled,
  });
  if (error) throw await withCurrentRevisions(fromDbError(error), args.ownerId, args.jobId);
  return data;
}

/** For Prateek's editPresentation command. title null keeps the current title. */
export async function rpcEditPresentation(args: {
  ownerId: string;
  jobId: string;
  expectedDocRevision: number;
  title: string | null;
  presentation: unknown;
}): Promise<number> {
  const { data, error } = await admin.rpc('br_edit_presentation', {
    p_owner_id: args.ownerId,
    p_job_id: args.jobId,
    p_expected_doc_revision: args.expectedDocRevision,
    p_title: args.title as string, // SQL uses coalesce(p_title, title)
    p_presentation: asJson(args.presentation),
  });
  if (error) throw await withCurrentRevisions(fromDbError(error), args.ownerId, args.jobId);
  return data;
}

export async function rpcPublish(args: {
  ownerId: string;
  jobId: string;
  expectedScopeRevision: number;
  tokenHash: string;
  questions: unknown[];
}): Promise<string> {
  const { data, error } = await admin.rpc('br_publish', {
    p_owner_id: args.ownerId,
    p_job_id: args.jobId,
    p_expected_scope_revision: args.expectedScopeRevision,
    p_token_hash: args.tokenHash,
    p_questions: asJson(args.questions),
  });
  if (error) throw await withCurrentRevisions(fromDbError(error), args.ownerId, args.jobId);
  return data;
}

export async function rpcRevoke(ownerId: string, jobId: string, questionnaireId: string) {
  const { error } = await admin.rpc('br_revoke', {
    p_owner_id: ownerId,
    p_job_id: jobId,
    p_questionnaire_id: questionnaireId,
  });
  if (error) throw fromDbError(error);
}

export async function rpcSubmit(tokenHash: string, answers: unknown[]): Promise<string> {
  const { data, error } = await admin.rpc('br_submit', { p_token_hash: tokenHash, p_answers: asJson(answers) });
  if (error) throw fromDbError(error);
  return data;
}

export async function rpcReview(args: {
  ownerId: string;
  jobId: string;
  responseId: string;
  expectedScopeRevision: number;
  action: 'accept' | 'reopen';
  nextState: State | null;
  applicationResults: unknown[];
}): Promise<number> {
  const { data, error } = await admin.rpc('br_review', {
    p_owner_id: args.ownerId,
    p_job_id: args.jobId,
    p_response_id: args.responseId,
    p_expected_scope_revision: args.expectedScopeRevision,
    p_action: args.action,
    p_next_state: asJson(args.nextState),
    p_application_results: asJson(args.applicationResults),
  });
  if (error) throw await withCurrentRevisions(fromDbError(error), args.ownerId, args.jobId);
  return data;
}
