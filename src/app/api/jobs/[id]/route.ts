import { route, parseJobId } from '@/lib/backend/http';
import { getJobDTO } from '@/lib/backend/jobs';
import { patchJob } from '@/lib/backend/patch';

// getJob: GET /api/jobs/[id] -> JobDTO (200). Read-only, no Gemini.
export const GET = route('getJob', async ({ params, ownerId }) => {
  return getJobDTO(ownerId, parseJobId(params.id));
});

// patchJob: PATCH /api/jobs/[id] -> JobDTO (200).
// Rules: Prateek's applyPatchCommand (commands.ts). Transport + commit: src/lib/backend/patch.ts.
export const PATCH = route('patchJob', async ({ params, body, ownerId }) => {
  return patchJob(ownerId, parseJobId(params.id), body);
});
