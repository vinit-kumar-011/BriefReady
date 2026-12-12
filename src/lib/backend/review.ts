import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ApplicationResult, Answers, type RequestFor } from '@/lib/contracts/schemas';
import { assertAppendOnlySources, assertCurrentResponse } from '@/lib/contracts/invariants';
import { AppError } from './errors';
import { applyResponseToState, buildJobDTO, compileState, parsePublished } from './dto';
import { getJobDTO } from './jobs';
import { loadOwnedSnapshot, revisionConflict, rpcReview } from './repository';

/** POST /api/jobs/[id]/review — whole-response accept or dismiss ('reopen'), atomically in SQL. */
export async function review(ownerId: string, jobId: string, body: RequestFor<'review'>) {
  const snap = await loadOwnedSnapshot(ownerId, jobId);
  const { job } = snap;
  if (job.scope_revision !== body.expectedScopeRevision) await revisionConflict(ownerId, jobId);

  // The response must belong to a questionnaire of THIS job (guessing a UUID gets you a 404).
  const response = snap.responses.find((r) => r.id === body.responseId);
  const questionnaire = response && snap.questionnaires.find((q) => q.id === response.questionnaire_id);
  if (!response || !questionnaire) throw new AppError('NOT_FOUND');
  if (response.review_state !== 'submitted') throw new AppError('INVALID_STATE');

  const storedAnswers = Answers.safeParse(response.answers);
  if (!storedAnswers.success) throw new AppError('UNSUPPORTED_STATE');

  if (body.action === 'reopen') {
    // Dismiss: no scope change, one 'dismissed' result per stored answer. Allowed for stale history too.
    const applicationResults = storedAnswers.data.map((a) => ({ questionId: a.questionId, outcome: 'dismissed' as const }));
    await rpcReview({
      ownerId,
      jobId,
      responseId: response.id,
      expectedScopeRevision: body.expectedScopeRevision,
      action: 'reopen',
      nextState: null,
      applicationResults,
    });
    return getJobDTO(ownerId, jobId);
  }

  // ACCEPT: publication must be current and not revoked.
  if (questionnaire.revoked_at !== null || questionnaire.scope_revision !== job.scope_revision) {
    throw new AppError('STALE_RESPONSE');
  }
  const dto = buildJobDTO(snap, ownerId);
  const current = dto.responses.find((r) => r.id === response.id)!;
  try {
    assertCurrentResponse(dto, current);
  } catch {
    throw new AppError('STALE_RESPONSE');
  }

  const published = parsePublished(questionnaire.questions);
  const newSourceIds = Object.fromEntries(published.map((q) => [q.id, randomUUID()])); // fresh, server-made
  let next;
  let applicationResults;
  try {
    const out = applyResponseToState({
      jobId,
      state: dto.state,
      published,
      response: current,
      ownerId,
      recordedAt: new Date().toISOString(),
      newSourceIds,
    });
    next = out.next;
    applicationResults = z.array(ApplicationResult).parse(out.applicationResults);
    assertAppendOnlySources(dto.state, next);
    compileState(jobId, next);
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw new AppError('INVALID_STATE');
  }

  await rpcReview({
    ownerId,
    jobId,
    responseId: response.id,
    expectedScopeRevision: body.expectedScopeRevision,
    action: 'accept',
    nextState: next,
    applicationResults,
  });
  return getJobDTO(ownerId, jobId);
}
