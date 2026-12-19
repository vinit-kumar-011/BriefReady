import type { Job } from '@/lib/contracts/schemas';

/** Deterministic orientation from the loaded project snapshot; never infers missing data. */
export function projectGuidance(job: Job | null) {
  if (!job) return { tab: null, action: null, why: 'Project details are not available yet.' };
  const pending = job.responses.some((response) => response.reviewState === 'submitted');
  if (pending) return { tab: 'questions', action: 'Review the client response', why: 'A response is submitted and needs your review before any changes are applied.' };
  if (!job.state.sources.length) return { tab: 'sources', action: 'Add client requirements', why: 'There are no captured source statements in this project yet.' };
  if (!job.compiledAt) return { tab: 'compile', action: 'Review scope', why: 'The current project has not produced a compiler result yet.' };
  if (job.compile.verdict !== 'compiled') return { tab: 'compile', action: 'Review scope', why: 'The compiler reported decisions or uncertainty to inspect.' };
  return { tab: 'brief', action: 'View the brief', why: 'Configured checks passed; human review is still necessary.' };
}
