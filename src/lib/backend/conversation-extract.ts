import 'server-only';
import { ExtractConversation, TranscriptDraft } from '@/lib/contracts/schemas';
import { GeminiExtractionError, extractConversationDraft } from '@/lib/ai/gemini';
import { validateConversationImage } from '@/lib/ai/image-validation';
import { limitAi } from './rate-limit';
import { AppError } from './errors';
import { loadOwnedJobRow, parseState } from './repository';

const EXTRACTION_FAILURE = 'The screenshot could not be transcribed. No image or transcript was saved. Try a clearer or smaller screenshot, or paste the text manually.';

export async function extractConversationForJob(ownerId: string, jobId: string, rawInput: unknown) {
  const input = ExtractConversation.parse(rawInput);
  const row = await loadOwnedJobRow(ownerId, jobId);
  if (row.scope_revision !== input.expectedScopeRevision) {
    throw new AppError('REVISION_CONFLICT', undefined, { currentScopeRevision: row.scope_revision, currentDocRevision: row.doc_revision });
  }
  parseState(jobId, row.state);
  // Share the existing five-per-minute AI budget; malformed images cannot bypass the owner bucket.
  await limitAi(ownerId);
  validateConversationImage(input.imageBase64, input.mimeType);

  let draft;
  try {
    draft = await extractConversationDraft(input.imageBase64, input.mimeType, row.scope_revision);
  } catch (error) {
    const retryable = error instanceof GeminiExtractionError ? error.retryable : true;
    throw new AppError('AI_UNAVAILABLE', EXTRACTION_FAILURE, { retryable });
  }

  // Provider latency may overlap a scope mutation; never return a draft labelled with a stale revision.
  const current = await loadOwnedJobRow(ownerId, jobId);
  if (current.scope_revision !== row.scope_revision) {
    throw new AppError('ANALYSIS_STALE', undefined, { currentScopeRevision: current.scope_revision, currentDocRevision: current.doc_revision, retryable: true });
  }
  return TranscriptDraft.parse({ ...draft, scopeRevision: row.scope_revision });
}
