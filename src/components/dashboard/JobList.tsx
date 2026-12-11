import type { JobSummary } from '@/hooks/use-jobs';
import { JobRow } from './JobRow';

export function JobList({ jobs }: { jobs: readonly JobSummary[] }) {
  return (
    <ul role="list" className="space-y-3">
      {jobs.map((job) => (
        <JobRow key={job.id} job={job} />
      ))}
    </ul>
  );
}
