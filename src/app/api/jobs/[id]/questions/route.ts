import { route, parseJobId } from '@/lib/backend/http';
import { publish } from '@/lib/backend/questionnaires';

// publish: POST /api/jobs/[id]/questions {expectedScopeRevision, selectedTestIds} -> {job, questionnaireId, url} (201)
export const POST = route('publish', async ({ params, body, ownerId }) => {
  return publish(ownerId, parseJobId(params.id), body);
});
