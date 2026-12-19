import { route, parseJobId } from '@/lib/backend/http';
import { loadOwnedJobRow } from '@/lib/backend/repository';
import { importReviewedConversation } from '@/lib/backend/conversation-import';

export const POST = route('importConversation', async ({ params, body, ownerId }) =>
  importReviewedConversation(ownerId, parseJobId(params.id), body), {
  // Same standard 64 KiB JSON body cap; do not inherit extraction's transport exception.
  before: async (_req, params, ownerId) => {
    const jobId = parseJobId(params.id);
    await loadOwnedJobRow(ownerId, jobId);
  },
});
