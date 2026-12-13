import 'server-only';
import { z } from 'zod';
import {
  PublicForm,
  PublishedQuestion,
  type Published,
  type RequestFor,
  type ResultFor,
} from '@/lib/contracts/schemas';
import { publishQuestion, answerOutcome } from '@/lib/contracts/templates';
import { assertPublication } from '@/lib/contracts/invariants';
import { admin } from '@/lib/supabase/admin';
import { AppError, fromDbError } from './errors';
import { parsePublished, stripMappings } from './dto';
import { getJobDTO } from './jobs';
import {
  loadOwnedJobRow,
  parseState,
  revisionConflict,
  rpcPublish,
  rpcRevoke,
  rpcSubmit,
} from './repository';
import { hashToken, newToken, shareUrl } from './tokens';

// ---------- owner: publish ----------

export async function publish(
  ownerId: string,
  jobId: string,
  body: RequestFor<'publish'>,
): Promise<ResultFor<'publish'>> {
  const job = await loadOwnedJobRow(ownerId, jobId);
  if (job.scope_revision !== body.expectedScopeRevision) await revisionConflict(ownerId, jobId);
  const state = parseState(jobId, job.state);

  // Fast check (SQL re-checks under lock): only one non-revoked link per job.
  const existing = await admin.from('questionnaires').select('id').eq('job_id', jobId).is('revoked_at', null).limit(1);
  if (existing.error) throw fromDbError(existing.error);
  if (existing.data?.length) throw new AppError('LINK_EXISTS');

  // Server builds the questions from canonical templates. Never accept question objects from the browser.
  const questions: Published[] = body.selectedTestIds.map((testId) => {
    const test = state.tests.find((t) => t.id === testId);
    if (!test || !test.active || test.state !== 'unresolved' || test.owner === 'freelancer') {
      throw new AppError('INVALID_STATE', 'One of the selected questions cannot be sent to the client.');
    }
    return PublishedQuestion.parse(publishQuestion(test));
  });
  try {
    assertPublication(state, questions);
  } catch {
    throw new AppError('INVALID_STATE');
  }

  const token = newToken();
  const questionnaireId = await rpcPublish({
    ownerId,
    jobId,
    expectedScopeRevision: body.expectedScopeRevision,
    tokenHash: hashToken(token),
    questions,
  });

  const url = shareUrl(token); // returned ONCE; never stored, logged or put in an event
  return { job: await getJobDTO(ownerId, jobId), questionnaireId, url };
}

// ---------- owner: revoke (idempotent, no revision change) ----------

export async function revoke(ownerId: string, jobId: string, body: RequestFor<'revoke'>) {
  await loadOwnedJobRow(ownerId, jobId); // 404 if not yours
  await rpcRevoke(ownerId, jobId, body.questionnaireId); // SQL checks questionnaire belongs to job
  return getJobDTO(ownerId, jobId);
}

// ---------- public: shared lookup ----------

async function findByTokenHash(tokenHash: string) {
  const { data: q, error } = await admin
    .from('questionnaires')
    .select('id, job_id, questions, revoked_at')
    .eq('token_hash', tokenHash)
    .maybeSingle();
  if (error) throw fromDbError(error);
  // Revoked is checked BEFORE duplicate, so a revoked link always just looks unavailable.
  if (!q || q.revoked_at !== null) throw new AppError('NOT_FOUND');

  const { data: used, error: rErr } = await admin.from('responses').select('id').eq('questionnaire_id', q.id).limit(1);
  if (rErr) throw fromDbError(rErr);
  if (used?.length) throw new AppError('ALREADY_SUBMITTED');
  return q;
}

/** Public form: live job title + immutable public questions. No test ids, mappings, owner or source. */
export async function getPublicForm(tokenHash: string): Promise<ResultFor<'getQuestionnaire'>> {
  const q = await findByTokenHash(tokenHash);
  const { data: job, error } = await admin.from('jobs').select('title').eq('id', q.job_id).maybeSingle();
  if (error) throw fromDbError(error);
  if (!job) throw new AppError('NOT_FOUND');

  const published = parsePublished(q.questions);
  const questions = published.map(({ optionMappings: _m, testIds: _t, ...pq }) => {
    void _m;
    void _t;
    return {
      id: pq.id,
      wording: pq.wording,
      kind: pq.kind,
      options: pq.options.map(({ id, label, semantics, requiresText }) => ({ id, label, semantics, requiresText })),
    };
  });
  return PublicForm.parse({ displayTitle: job.title, questions });
}

/** Public submit: exact answer set + per-answer context check, then ONE atomic SQL call. */
export async function submitAnswers(
  tokenHash: string,
  body: RequestFor<'submitQuestionnaire'>,
): Promise<ResultFor<'submitQuestionnaire'>> {
  const q = await findByTokenHash(tokenHash);
  const published = parsePublished(q.questions);

  const answerIds = new Set(body.answers.map((a) => a.questionId));
  if (answerIds.size !== published.length || !published.every((p) => answerIds.has(p.id))) {
    throw new AppError('VALIDATION_ERROR', 'Please answer every question.');
  }
  for (const a of body.answers) {
    const question = published.find((p) => p.id === a.questionId)!;
    try {
      answerOutcome(stripMappings(question), a); // throws if option/text does not fit this question
    } catch {
      throw new AppError('VALIDATION_ERROR', 'One of the answers is not valid for its question.');
    }
  }

  // SQL locks job -> questionnaire, re-checks revoke/duplicate/answers, writes response + event together.
  const responseId = await rpcSubmit(tokenHash, body.answers);
  return { responseId: z.string().uuid().parse(responseId), message: 'Answers received' };
}
