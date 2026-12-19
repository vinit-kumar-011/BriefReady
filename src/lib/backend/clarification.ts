import 'server-only';
import { PublishResult, type RequestFor, type ResultFor } from '@/lib/contracts/schemas';
import { assertPublication } from '@/lib/contracts/invariants';
import { AppError } from './errors';
import { buildJobDTO, compileState, parsePublished } from './dto';
import { getJobDTO } from './jobs';
import { loadOwnedSnapshot, parseState, revisionConflict, rpcPublishNext } from './repository';
import { canonicalQuestionsForSelectedTests, createClarificationPlan, hasCurrentAcceptanceProvenance } from '@/lib/compiler/round3/clarification';
import { hashToken, newToken, shareUrl } from './tokens';

export async function getClarificationPlan(ownerId: string, jobId: string): Promise<ResultFor<'getClarificationPlan'>> {
  const snapshot = await loadOwnedSnapshot(ownerId, jobId);
  const state = parseState(jobId, snapshot.job.state);
  // Validate canonical compiler output and all persisted lifecycle records before planning.
  buildJobDTO(snapshot, ownerId);
  compileState(jobId, state);
  for (const questionnaire of snapshot.questionnaires) {
    if (!Number.isInteger(questionnaire.scope_revision) || questionnaire.scope_revision < 0) throw new AppError('UNSUPPORTED_STATE');
    parsePublished(questionnaire.questions);
  }
  for (const response of snapshot.responses) if (!['submitted', 'accepted', 'reopened'].includes(response.review_state)) throw new AppError('UNSUPPORTED_STATE');
  try {
    return createClarificationPlan({ ownerId, jobId, scopeRevision: snapshot.job.scope_revision, state, questionnaires: snapshot.questionnaires, responses: snapshot.responses, events: snapshot.events });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('UNSUPPORTED_STATE');
  }
}

export async function publishNext(ownerId: string, jobId: string, body: RequestFor<'publishNext'>): Promise<ResultFor<'publishNext'>> {
  if (body.confirmReplace !== true) throw new AppError('VALIDATION_ERROR');
  const snapshot = await loadOwnedSnapshot(ownerId, jobId);
  if (snapshot.job.scope_revision !== body.expectedScopeRevision) await revisionConflict(ownerId, jobId);
  const previous = snapshot.questionnaires.find((questionnaire) => questionnaire.id === body.previousQuestionnaireId);
  if (!previous) throw new AppError('NOT_FOUND');
  const currentRows = snapshot.questionnaires.filter((questionnaire) => questionnaire.revoked_at === null);
  if (currentRows.length !== 1 || currentRows[0].id !== previous.id) throw new AppError('INVALID_STATE');
  const response = snapshot.responses.find((item) => item.questionnaire_id === previous.id);
  const continuationValid = response?.review_state === 'reopened'
    ? previous.scope_revision === snapshot.job.scope_revision
    : hasCurrentAcceptanceProvenance({ ownerId, jobId, scopeRevision: snapshot.job.scope_revision, questionnaire: previous, response, events: snapshot.events });
  if (!continuationValid) throw new AppError('INVALID_STATE');

  const rawState = parseState(jobId, snapshot.job.state);
  buildJobDTO(snapshot, ownerId);
  parsePublished(previous.questions);
  compileState(jobId, rawState);
  if (new Set(body.selectedTestIds).size !== body.selectedTestIds.length) throw new AppError('VALIDATION_ERROR');
  let canonical: ReturnType<typeof canonicalQuestionsForSelectedTests>['canonical'];
  let questions: ReturnType<typeof canonicalQuestionsForSelectedTests>['questions'];
  try {
    ({ canonical, questions } = canonicalQuestionsForSelectedTests(jobId, rawState, body.selectedTestIds));
  } catch {
    throw new AppError('INVALID_STATE', 'One or more selected decisions are no longer eligible.');
  }
  try { assertPublication(canonical, questions); } catch { throw new AppError('INVALID_STATE'); }

  const token = newToken();
  const url = shareUrl(token); // validate the trusted APP_URL before the atomic write
  const tokenHash = hashToken(token);
  let questionnaireId: string;
  try {
    questionnaireId = await rpcPublishNext({
      ownerId, jobId, expectedScopeRevision: body.expectedScopeRevision,
      previousQuestionnaireId: previous.id, tokenHash, questions,
    });
  } catch (error) {
    if (error instanceof AppError && (error.code === 'TEMPORARY_UNAVAILABLE' || error.code === 'INTERNAL')) {
      throw new AppError('TEMPORARY_UNAVAILABLE', 'The publication outcome is unknown. Refresh the project before any write; if the replacement exists but its one-time URL was not received, revoke the current link and publish a new round.', { retryable: false });
    }
    throw error;
  }
  // The RPC committed. If its canonical read fails, never retry and never fabricate a recoverable token.
  try {
    return PublishResult.parse({ job: await getJobDTO(ownerId, jobId), questionnaireId, url });
  } catch {
    throw new AppError('TEMPORARY_UNAVAILABLE', 'The replacement may have committed, but its result could not be confirmed. Refresh the project; if you did not receive the one-time URL, revoke the current link and publish a new round.', { retryable: false });
  }
}
