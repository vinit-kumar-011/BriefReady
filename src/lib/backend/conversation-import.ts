import 'server-only';
import { randomUUID } from 'node:crypto';
import { ImportConversation, ImportedConversation, JobState, Source, Compile as CompileSchema, type ImportedConversation as ImportedConversationType, type State } from '@/lib/contracts/schemas';
import { referenceCompiler } from '@/lib/contracts/reference-compiler';
import { assertAppendOnlySources, assertState } from '@/lib/contracts/invariants';
import { AppError } from './errors';
import { getJobDTO } from './jobs';
import { loadOwnedJobRow, parseState, rpcApplyScope } from './repository';

function stateWithDerivedTests(jobId: string, state: State): State {
  const next = JobState.parse(referenceCompiler.deriveTests(jobId, state));
  assertState(jobId, next);
  return next;
}

export async function importReviewedConversation(ownerId: string, jobId: string, rawInput: unknown): Promise<ImportedConversationType> {
  const input = ImportConversation.parse(rawInput);
  const row = await loadOwnedJobRow(ownerId, jobId);
  if (row.scope_revision !== input.expectedScopeRevision) {
    throw new AppError('REVISION_CONFLICT', undefined, { currentScopeRevision: row.scope_revision, currentDocRevision: row.doc_revision });
  }
  const before = parseState(jobId, row.state);
  const createdAt = new Date().toISOString();
  const sources = input.segments.map((segment) => Source.parse({
    id: randomUUID(), text: segment.text, kind: 'clarification', speaker: segment.speaker,
    reviewed: true, createdAt,
  }));
  const nextState = stateWithDerivedTests(jobId, { ...before, sources: [...before.sources, ...sources] });
  assertAppendOnlySources(before, nextState);
  CompileSchema.parse(referenceCompiler.compile(jobId, nextState));

  try {
    await rpcApplyScope({
      ownerId, jobId, expectedScopeRevision: input.expectedScopeRevision,
      nextState, eventType: 'source_added', summary: 'Reviewed clarification sources imported', compiled: true,
    });
  } catch (error) {
    if (error instanceof AppError && (error.code === 'NOT_FOUND' || error.code === 'REVISION_CONFLICT')) throw error;
    throw new AppError('SOURCE_SAVE_FAILED', undefined, { retryable: true });
  }

  const job = await getJobDTO(ownerId, jobId);
  return ImportedConversation.parse({ job, importedSourceIds: sources.map((source) => source.id) });
}
