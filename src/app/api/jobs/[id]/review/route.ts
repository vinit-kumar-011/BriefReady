import { route, parseJobId } from '@/lib/backend/http';
import { review } from '@/lib/backend/review';

// review: POST /api/jobs/[id]/review {expectedScopeRevision, responseId, action:'accept'|'reopen'} -> JobDTO (200)
export const POST = route('review', async ({ params, body, ownerId }) => {
  return review(ownerId, parseJobId(params.id), body);
});
