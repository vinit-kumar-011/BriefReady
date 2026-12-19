import { route, parseJobId } from '@/lib/backend/http';
import { loadOwnedJobRow } from '@/lib/backend/repository';
import { extractConversationForJob } from '@/lib/backend/conversation-extract';
import { MAX_BASE64_CHARS } from '@/lib/ai/image-validation';
import { AppError } from '@/lib/backend/errors';

export const POST = route('extractConversation', async ({ params, body, ownerId }) =>
  extractConversationForJob(ownerId, parseJobId(params.id), body), {
  maxBodyBytes: 2_900_000,
  beforeParse: (raw) => {
    if (raw !== null && typeof raw === 'object' && 'imageBase64' in raw && typeof raw.imageBase64 === 'string' && raw.imageBase64.length > MAX_BASE64_CHARS) {
      throw new AppError('PAYLOAD_TOO_LARGE');
    }
  },
  // Reject unauthenticated/foreign/invalid job paths before reading a potentially large image body.
  before: async (_req, params, ownerId) => {
    const jobId = parseJobId(params.id);
    await loadOwnedJobRow(ownerId, jobId);
  },
});
