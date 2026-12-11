import type { JobSummary } from '@/hooks/use-jobs';
import type { Verdict } from './verdict';
import { shortId } from './format';

export type JobFilter = 'all' | 'review' | Verdict;

export interface JobCounts {
  all: number;
  review: number;
  failed: number;
  warning: number;
  compiled: number;
}

export function countJobs(jobs: readonly JobSummary[]): JobCounts {
  const counts: JobCounts = { all: jobs.length, review: 0, failed: 0, warning: 0, compiled: 0 };
  for (const job of jobs) {
    if (job.pendingResponse) counts.review += 1;
    counts[job.verdict] += 1;
  }
  return counts;
}

export function sortByUpdated(jobs: readonly JobSummary[]): JobSummary[] {
  return [...jobs].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export function applyJobFilters(
  jobs: readonly JobSummary[],
  filter: JobFilter,
  query: string,
): JobSummary[] {
  const needle = query.trim().toLowerCase();
  return jobs.filter((job) => {
    if (filter === 'review' && !job.pendingResponse) return false;
    if (filter !== 'all' && filter !== 'review' && job.verdict !== filter) return false;
    if (!needle) return true;
    return (
      job.title.toLowerCase().includes(needle) ||
      shortId(job.id).toLowerCase().includes(needle) ||
      job.id.toLowerCase().includes(needle)
    );
  });
}
