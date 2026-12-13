import { route } from '@/lib/backend/http';
import { createJob, listJobs } from '@/lib/backend/jobs';

// listJobs: GET /api/jobs -> JobSummary[] (200)
export const GET = route('listJobs', async ({ ownerId }) => {
  return listJobs(ownerId);
});

// createJob: POST /api/jobs {title} -> JobDTO (201)
export const POST = route('createJob', async ({ body, ownerId }) => {
  return createJob(ownerId, body.title);
});
