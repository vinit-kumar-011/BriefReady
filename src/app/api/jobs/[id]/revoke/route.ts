import { route, parseJobId } from '@/lib/backend/http';
import { revoke } from '@/lib/backend/questionnaires';

// revoke: POST /api/jobs/[id]/revoke {questionnaireId} -> JobDTO (200). Idempotent.
export const POST = route('revoke', async ({ params, body, ownerId }) => {
  return revoke(ownerId, parseJobId(params.id), body);
});
