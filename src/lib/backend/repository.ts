import 'server-only';
import { isDeepStrictEqual } from 'node:util';
import { STATE_VERSION } from '@/lib/contracts/protocol';
import { BaselineSummary, JobState, QuestionnaireSummary, SnapshotV1, type BaselineSummary as BaselineSummaryType, type State } from '@/lib/contracts/schemas';
import { assertState } from '@/lib/contracts/invariants';
import { compile as compileState } from '@/lib/contracts/reference-compiler';
import { included } from '@/lib/contracts/templates';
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

const fingerprint = (job: JobRow, responses: ResponseRow[], questionnaires: QuestionnaireRow[], events: EventRow[]) =>
  JSON.stringify([
    job.scope_revision,
    job.doc_revision,
    questionnaires.map((q) => [q.id, q.revoked_at, q.scope_revision]).sort(),
    responses.map((r) => [r.id, r.review_state]).sort(),
    events.map((e) => [e.id, e.type, e.scope_revision, e.actor_id, e.payload]).sort(),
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
      fingerprint(job, children.responses, children.questionnaires, children.events) ===
      fingerprint(again, recheck.responses, recheck.questionnaires, recheck.events)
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

// ---------- Round 3 private persistence adapters ----------

export type ScopeBaselineRow = Tables['scope_baselines']['Row'];
export type ScopeBaselineSnapshot = ReturnType<typeof SnapshotV1.parse>;

function validatedBaselineSnapshot(row: ScopeBaselineRow): ScopeBaselineSnapshot {
  const snapshot = SnapshotV1.safeParse(row.snapshot);
  if (!snapshot.success || snapshot.data.jobId !== row.job_id ||
      snapshot.data.scopeRevision !== row.scope_revision || snapshot.data.docRevision !== row.doc_revision) {
    throw new AppError('UNSUPPORTED_STATE');
  }
  try { assertState(row.job_id, snapshot.data.state); } catch { throw new AppError('UNSUPPORTED_STATE'); }
  return snapshot.data;
}

function baselineSummary(row: ScopeBaselineRow): BaselineSummaryType {
  const snapshot = validatedBaselineSnapshot(row);
  return BaselineSummary.parse({
    id: row.id, version: row.version, label: row.label,
    scopeRevision: row.scope_revision, docRevision: row.doc_revision,
    createdAt: row.created_at, verdict: snapshot.compile.verdict,
    includedCount: snapshot.state.requirements.filter(included).length,
    blockersCount: snapshot.compile.blockers.length,
    warningsCount: snapshot.compile.warnings.length,
  });
}

/** Owner check precedes any baseline query; raw snapshots never leave this server-only repository. */
export async function listOwnedBaselines(ownerId: string, jobId: string): Promise<BaselineSummaryType[]> {
  await loadOwnedJobRow(ownerId, jobId);
  const { data, error } = await admin.from('scope_baselines').select('*').eq('job_id', jobId).order('version', { ascending: false });
  if (error) throw fromDbError(error);
  return (data ?? []).map(baselineSummary);
}

export async function loadOwnedBaselineForComparison(ownerId: string, jobId: string, baselineId: string): Promise<{ summary: BaselineSummaryType; snapshot: ScopeBaselineSnapshot }> {
  await loadOwnedJobRow(ownerId, jobId);
  const { data, error } = await admin.from('scope_baselines').select('*').eq('job_id', jobId).eq('id', baselineId).maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new AppError('NOT_FOUND');
  return { summary: baselineSummary(data), snapshot: validatedBaselineSnapshot(data) };
}

/** Owner-checked single-row lookup; only the summary is suitable for API output. */
export async function getOwnedBaseline(ownerId: string, jobId: string, baselineId: string): Promise<BaselineSummaryType> {
  return (await loadOwnedBaselineForComparison(ownerId, jobId, baselineId)).summary;
}

/** Canonical snapshot is validated in trusted backend before invoking atomic SQL persistence. */
export async function rpcCreateBaseline(args: {
  ownerId: string; jobId: string; expectedScopeRevision: number; expectedDocRevision: number;
  label: string; snapshot: unknown;
}): Promise<BaselineSummaryType> {
  const snapshot = SnapshotV1.safeParse(args.snapshot);
  if (!snapshot.success || snapshot.data.jobId !== args.jobId || snapshot.data.scopeRevision !== args.expectedScopeRevision || snapshot.data.docRevision !== args.expectedDocRevision || Buffer.byteLength(JSON.stringify(snapshot.data), 'utf8') > 1_048_576 || !BaselineSummary.shape.label.safeParse(args.label).success) {
    throw new AppError('VALIDATION_ERROR');
  }
  const job = await loadOwnedJobRow(args.ownerId, args.jobId);
  if (job.scope_revision !== args.expectedScopeRevision || job.doc_revision !== args.expectedDocRevision) {
    throw await withCurrentRevisions(new AppError('REVISION_CONFLICT'), args.ownerId, args.jobId);
  }
  if (job.title !== snapshot.data.title || !isDeepStrictEqual(job.state, snapshot.data.state) || !isDeepStrictEqual(job.presentation, snapshot.data.presentation)) {
    throw new AppError('INVALID_STATE');
  }
  try { assertState(args.jobId, snapshot.data.state); } catch { throw new AppError('UNSUPPORTED_STATE'); }
  if (!isDeepStrictEqual(compileState(args.jobId, snapshot.data.state), snapshot.data.compile)) throw new AppError('INVALID_STATE');
  const { data: id, error } = await admin.rpc('br_create_baseline', {
    p_owner_id: args.ownerId, p_job_id: args.jobId,
    p_expected_scope_revision: args.expectedScopeRevision,
    p_expected_doc_revision: args.expectedDocRevision,
    p_label: args.label, p_snapshot: asJson(snapshot.data),
  });
  if (error) throw await withCurrentRevisions(fromDbError(error), args.ownerId, args.jobId);
  if (!BaselineSummary.shape.id.safeParse(id).success) throw new AppError('INTERNAL');
  const { data, error: readError } = await admin.from('scope_baselines').select('*').eq('job_id', args.jobId).eq('id', id).maybeSingle();
  if (readError) throw fromDbError(readError);
  if (!data) throw new AppError('TEMPORARY_UNAVAILABLE', undefined, { retryable: true });
  return baselineSummary(data);
}

/** Transaction result is never automatically retried: a transport failure may follow a commit. */
export async function rpcPublishNext(args: {
  ownerId: string; jobId: string; expectedScopeRevision: number; previousQuestionnaireId: string;
  tokenHash: string; questions: unknown[];
}): Promise<string> {
  if (!/^[a-f0-9]{64}$/.test(args.tokenHash) || args.questions.length < 1 || args.questions.length > 3) throw new AppError('VALIDATION_ERROR');
  await loadOwnedJobRow(args.ownerId, args.jobId);
  const { data, error } = await admin.rpc('br_publish_next', {
    p_owner_id: args.ownerId, p_job_id: args.jobId,
    p_expected_scope_revision: args.expectedScopeRevision,
    p_previous_questionnaire_id: args.previousQuestionnaireId,
    p_token_hash: args.tokenHash, p_questions: asJson(args.questions),
  });
  if (error) throw await withCurrentRevisions(fromDbError(error), args.ownerId, args.jobId);
  if (!QuestionnaireSummary.shape.id.safeParse(data).success) throw new AppError('INTERNAL');
  return data;
}
