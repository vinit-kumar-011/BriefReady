import 'server-only';
import { randomUUID } from 'node:crypto';
import { STATE_VERSION } from '@/lib/contracts/protocol';
import { JobState, type Job, type ResultFor } from '@/lib/contracts/schemas';
import { referenceCompiler } from '@/lib/contracts/reference-compiler';
import { assertState } from '@/lib/contracts/invariants';
import { AppError } from './errors';
import { buildJobDTO, compileState, isStale, iso } from './dto';
import { loadOwnedJobsForList, loadOwnedSnapshot, parseState, rpcCreateJob } from './repository';

/** Fresh coherent JobDTO for an owned job. Used after every successful write too. */
export async function getJobDTO(ownerId: string, jobId: string): Promise<Job> {
  const snap = await loadOwnedSnapshot(ownerId, jobId);
  return buildJobDTO(snap, ownerId);
}

/** listJobs: summaries only. No token hashes, no raw state, no Gemini. Empty list = []. */
export async function listJobs(ownerId: string): Promise<ResultFor<'listJobs'>> {
  const { jobs, questionnaires, responses } = await loadOwnedJobsForList(ownerId);
  const qById = new Map(questionnaires.map((q) => [q.id, q]));
  return jobs.map((job) => {
    const state = parseState(job.id, job.state);
    const verdict = compileState(job.id, state).verdict;
    const pendingResponse = responses.some((r) => {
      const q = qById.get(r.questionnaire_id);
      return q?.job_id === job.id && r.review_state === 'submitted' && !isStale(r, q, job);
    });
    return {
      id: job.id,
      title: job.title,
      scopeRevision: job.scope_revision,
      docRevision: job.doc_revision,
      updatedAt: iso(job.updated_at),
      verdict,
      pendingResponse,
    };
  });
}

/** createJob: server UUID, empty v1 state, derived tests, invariants checked BEFORE the RPC. */
export async function createJob(ownerId: string, title: string): Promise<Job> {
  const jobId = randomUUID();
  const empty = { version: STATE_VERSION, sources: [], requirements: [], tests: [], unsupported: [] };
  const parsed = JobState.safeParse(referenceCompiler.deriveTests(jobId, empty));
  if (!parsed.success) throw new AppError('INTERNAL');
  assertState(jobId, parsed.data);
  compileState(jobId, parsed.data); // must compile (verdict 'failed' is expected and fine)

  await rpcCreateJob(ownerId, jobId, title, parsed.data);
  return getJobDTO(ownerId, jobId);
}
