import 'server-only';
import { randomUUID } from 'node:crypto';
import { extractCandidates, GeminiExtractionError } from '@/lib/ai/gemini';
import { JobState, type RequestFor } from '@/lib/contracts/schemas';
import { referenceCompiler } from '@/lib/contracts/reference-compiler';
import { assertState } from '@/lib/contracts/invariants';
import { applyExtraction } from './analysis';
import { AppError } from './errors';
import { getJobDTO } from './jobs';
import { limitAi } from './rate-limit';
import { loadOwnedJobRow, parseState, revisionConflict, rpcApplyScope } from './repository';

export async function compileJob(ownerId: string, jobId: string, body: RequestFor<'compile'>) {
  const row = await loadOwnedJobRow(ownerId, jobId);
  if (row.scope_revision !== body.expectedScopeRevision) await revisionConflict(ownerId, jobId);
  let state = parseState(jobId, row.state);
  let revision = row.scope_revision;
  if ('text' in body && state.sources.some(s => s.kind === 'original')) {
    throw new AppError('INVALID_STATE', 'An original source already exists. Analyze the saved source instead.');
  }
  if ('sourceId' in body && !state.sources.some(s => s.id === body.sourceId)) throw new AppError('NOT_FOUND');
  await limitAi(ownerId);
  let sourceId: string;
  if ('text' in body) {
    sourceId = randomUUID();
    // The original-source form explicitly asks for the client's own words.
    // Extraction results themselves are always unreviewed; owner review is still required.
    state = JobState.parse(referenceCompiler.deriveTests(jobId, {
      ...state, sources: [...state.sources, { id: sourceId, text: body.text, kind: 'original', speaker: 'client', reviewed: true, createdAt: new Date().toISOString() }],
    }));
    assertState(jobId, state);
    try {
      revision = await rpcApplyScope({ ownerId, jobId, expectedScopeRevision: revision, nextState: state, eventType: 'source_added', summary: 'Original source saved', compiled: false });
    } catch (error) {
      if (error instanceof AppError && error.code === 'REVISION_CONFLICT') throw error;
      throw new AppError('SOURCE_SAVE_FAILED', undefined, { retryable: true });
    }
  } else sourceId = body.sourceId;
  const source = state.sources.find(s => s.id === sourceId);
  if (!source) throw new AppError('NOT_FOUND');
  let extraction;
  try {
    extraction = await extractCandidates(source.text);
  } catch (error) {
    throw new AppError('AI_UNAVAILABLE', undefined, { savedSourceId: sourceId, retryable: error instanceof GeminiExtractionError ? error.retryable : false });
  }
  const latest = await loadOwnedJobRow(ownerId, jobId);
  if (latest.scope_revision !== revision) throw new AppError('ANALYSIS_STALE', undefined, { savedSourceId: sourceId, currentScopeRevision: latest.scope_revision, currentDocRevision: latest.doc_revision });
  const extracted = applyExtraction(state, sourceId, source.text, extraction);
  const next = JobState.parse(referenceCompiler.deriveTests(jobId, extracted.state));
  assertState(jobId, next);
  try {
    await rpcApplyScope({ ownerId, jobId, expectedScopeRevision: revision, nextState: next, eventType: 'analysis_applied', summary: 'Source analysis applied', compiled: true });
  } catch (error) {
    if (error instanceof AppError && error.code === 'REVISION_CONFLICT') throw new AppError('ANALYSIS_STALE', undefined, { ...error.extras, savedSourceId: sourceId });
    throw error;
  }
  return getJobDTO(ownerId, jobId);
}
