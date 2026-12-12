import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  Answers,
  ApplicationResult,
  Compile,
  JobState,
  Presentation,
  PublishedQuestion,
  Question,
  type Job,
  type Published,
  type State,
  type Submitted,
} from '@/lib/contracts/schemas';
import { referenceCompiler } from '@/lib/contracts/reference-compiler';
import { answerOutcome } from '@/lib/contracts/templates';
import { assertCurrentResponse, assertPublication, assertState } from '@/lib/contracts/invariants';
import { AppError } from './errors';
import { parseState, type JobRow, type JobSnapshot, type QuestionnaireRow, type ResponseRow } from './repository';

type QuestionT = z.infer<typeof Question>;
type EffectiveState = 'unresolved' | 'resolved' | 'not_applicable' | 'submitted';

/** Postgres gives '2026-12-10 10:00:00.123+00'; the contract wants ISO with offset. */
export const iso = (t: string) => new Date(t).toISOString();
const isoOrNull = (t: string | null) => (t ? iso(t) : null);

const newestFirst = <T extends { createdAt: string; id: string }>(a: T, b: T) =>
  b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);

/** Stored questionnaire JSON -> PublishedQuestion[] (server-only; contains optionMappings). */
export function parsePublished(raw: unknown): Published[] {
  const parsed = z.array(PublishedQuestion).min(1).max(3).safeParse(raw);
  if (!parsed.success) throw new AppError('UNSUPPORTED_STATE');
  return parsed.data;
}

/** Owner-visible question: optionMappings removed BEFORE validation (do not rely on strip). */
export function stripMappings(q: Published): QuestionT {
  const { optionMappings: _omit, ...rest } = q;
  void _omit;
  return Question.parse(rest);
}

export function compileState(jobId: string, state: State) {
  const result = Compile.safeParse(referenceCompiler.compile(jobId, state));
  if (!result.success) throw new AppError('INTERNAL'); // never send partial invented data
  return result.data;
}

function questionnaireStatus(q: QuestionnaireRow, responses: ResponseRow[]) {
  if (q.revoked_at) return 'revoked' as const;
  return responses.some((r) => r.questionnaire_id === q.id) ? ('answered' as const) : ('active' as const);
}

/** stale = submitted AND (link revoked OR published at another scope revision). */
export function isStale(r: ResponseRow, q: QuestionnaireRow | undefined, job: JobRow) {
  return r.review_state === 'submitted' && (!q || q.revoked_at !== null || q.scope_revision !== job.scope_revision);
}

function mapResponse(r: ResponseRow, q: QuestionnaireRow | undefined, job: JobRow): Submitted {
  const answers = Answers.safeParse(r.answers);
  const results = z.array(ApplicationResult).safeParse(r.application_results);
  if (!answers.success || !results.success) throw new AppError('UNSUPPORTED_STATE');
  return {
    id: r.id,
    questionnaireId: r.questionnaire_id,
    answers: answers.data,
    applicationResults: results.data,
    reviewState: r.review_state as Submitted['reviewState'],
    submittedAt: iso(r.submitted_at),
    reviewedAt: isoOrNull(r.reviewed_at),
    stale: isStale(r, q, job),
  };
}

/** Diff of test ids between the real state and a projected one. */
function diffTests(actual: State, projected: State) {
  const before = new Map(actual.tests.map((t) => [t.id, t]));
  const after = new Map(projected.tests.map((t) => [t.id, t]));
  const resolvedTestIds: string[] = [];
  const activatedTestIds: string[] = [];
  const deactivatedTestIds: string[] = [];
  const reopenedTestIds: string[] = [];
  for (const [id, t] of after) {
    const old = before.get(id);
    if ((!old || !old.active) && t.active) activatedTestIds.push(id);
    if (old && old.state === 'unresolved' && t.state === 'resolved') resolvedTestIds.push(id);
    if (old && old.state === 'resolved' && t.state === 'unresolved') reopenedTestIds.push(id);
  }
  for (const [id, old] of before) {
    const t = after.get(id);
    if (old.active && (!t || !t.active)) deactivatedTestIds.push(id);
  }
  return { resolvedTestIds, activatedTestIds, deactivatedTestIds, reopenedTestIds };
}

/**
 * Semantic part of accept/preview: apply a reviewed response to a CLONE of state.
 * (Prateek owns these semantics; if he exposes a core service with the same job, call it here instead.)
 */
export function applyResponseToState(args: {
  jobId: string;
  state: State;
  published: Published[];
  response: Submitted;
  ownerId: string;
  recordedAt: string;
  newSourceIds: Record<string, string>;
}) {
  assertPublication(args.state, args.published);
  const out = referenceCompiler.applyReviewedResponse(
    args.jobId,
    structuredClone(args.state),
    args.published,
    args.response.answers,
    args.response.id,
    args.ownerId,
    args.recordedAt,
    args.newSourceIds,
  );
  const next = JobState.parse(out.state);
  assertState(args.jobId, next);
  return { next, applicationResults: out.applicationResults };
}

/** Builds the full JobDTO from one coherent snapshot. Read-only: never writes, never calls Gemini. */
export function buildJobDTO(snap: JobSnapshot, ownerId: string): Job {
  const { job } = snap;
  const state = parseState(job.id, job.state);
  const presentation = Presentation.safeParse(job.presentation);
  if (!presentation.success) throw new AppError('UNSUPPORTED_STATE');
  const compile = compileState(job.id, state);

  const qById = new Map(snap.questionnaires.map((q) => [q.id, q]));
  const publishedById = new Map(snap.questionnaires.map((q) => [q.id, parsePublished(q.questions)]));

  const questionnaires = snap.questionnaires
    .map((q) => ({
      id: q.id,
      scopeRevision: q.scope_revision,
      status: questionnaireStatus(q, snap.responses),
      createdAt: iso(q.created_at),
      revokedAt: isoOrNull(q.revoked_at),
      questions: publishedById.get(q.id)!.map(stripMappings),
    }))
    .sort(newestFirst);

  const responses = snap.responses
    .map((r) => mapResponse(r, qById.get(r.questionnaire_id), job))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt) || b.id.localeCompare(a.id));

  const events = snap.events
    .map((e) => ({
      id: e.id,
      actorId: e.actor_id,
      actorKind: e.actor_kind as Job['events'][number]['actorKind'],
      type: e.type as Job['events'][number]['type'],
      summary: e.summary,
      scopeRevision: e.scope_revision,
      docRevision: e.doc_revision,
      createdAt: iso(e.created_at),
    })) // payload is NEVER returned
    .sort(newestFirst);

  const effectiveTestStates: Record<string, EffectiveState> = Object.fromEntries(
    state.tests.map((t) => [t.id, t.state]),
  );

  const base: Job = {
    id: job.id,
    title: job.title,
    scopeRevision: job.scope_revision,
    docRevision: job.doc_revision,
    updatedAt: iso(job.updated_at),
    compiledAt: isoOrNull(job.compiled_at),
    state,
    presentation: presentation.data,
    effectiveTestStates,
    compile,
    questionnaires,
    responses,
    events,
    reviewPreview: null,
  };

  // Current pending response: submitted and not stale (at most one can exist).
  const pending = responses.find((r) => r.reviewState === 'submitted' && !r.stale);
  if (!pending) return base;

  try {
    assertCurrentResponse(base, pending);
    const published = publishedById.get(pending.questionnaireId)!;

    // Overlay 'submitted' only for answers that would be applied. Persisted Test.state is untouched.
    for (const a of pending.answers) {
      const q = published.find((p) => p.id === a.questionId)!;
      if (answerOutcome(stripMappings(q), a) === 'applied') effectiveTestStates[q.testIds[0]] = 'submitted';
    }

    // Preview on a clone with TRANSIENT ids/time. Nothing here is ever committed.
    const transientIds = Object.fromEntries(published.map((q) => [q.id, randomUUID()]));
    const { next } = applyResponseToState({
      jobId: job.id,
      state,
      published,
      response: pending,
      ownerId,
      recordedAt: new Date().toISOString(),
      newSourceIds: transientIds,
    });
    const projected = compileState(job.id, next);
    base.reviewPreview = {
      responseId: pending.id,
      ...diffTests(state, next),
      verdict: projected.verdict,
      blockers: projected.blockers,
    };
  } catch {
    // Not eligible for review (e.g. tests changed): show it as history only.
    base.reviewPreview = null;
    base.effectiveTestStates = Object.fromEntries(state.tests.map((t) => [t.id, t.state]));
  }
  return base;
}
