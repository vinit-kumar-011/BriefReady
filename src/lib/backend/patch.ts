import 'server-only';
import type { Job, Patch } from '@/lib/contracts/schemas';
import { applyPatchCommand, type CommandResult } from './commands'; // Prateek's PATCH logic
import { AppError } from './errors';
import { getJobDTO } from './jobs';
import { revisionConflict, rpcApplyScope, rpcEditPresentation } from './repository';

const SUMMARIES: Record<Patch['action'], string> = {
  appendClarification: 'Clarification added',
  proposeRequirement: 'Requirement proposed',
  reviewRequirement: 'Requirement reviewed',
  resolveTest: 'Test resolved',
  reopenTest: 'Test reopened',
  editPresentation: 'Brief edited',
};

/**
 * PATCH /api/jobs/[id] — transport + persistence (Aayushman).
 * The business rules are Prateek's applyPatchCommand(); this file only:
 * loads the owned job, runs his pure command, and commits the result with ONE RPC.
 */
export async function patchJob(ownerId: string, jobId: string, body: Patch): Promise<Job> {
  const job = await getJobDTO(ownerId, jobId); // 404 if not yours

  // Fast revision check here, so a stale screen gets a proper 409 with current revisions.
  if (body.action === 'editPresentation') {
    if (body.expectedDocRevision !== job.docRevision) await revisionConflict(ownerId, jobId);
  } else if (body.expectedScopeRevision !== job.scopeRevision) {
    await revisionConflict(ownerId, jobId);
  }

  let result: CommandResult;
  try {
    result = applyPatchCommand(job, body, ownerId);
  } catch (e) {
    const message = e instanceof Error ? e.message : '';
    if (/revision conflict/i.test(message)) await revisionConflict(ownerId, jobId);
    // Prateek's messages are written for users (no secrets), so they can be shown as-is.
    throw new AppError('INVALID_STATE', message || undefined);
  }

  if (body.action === 'editPresentation') {
    if (result.documentChanged) {
      await rpcEditPresentation({
        ownerId,
        jobId,
        expectedDocRevision: body.expectedDocRevision,
        title: result.title,
        presentation: result.presentation,
      });
    }
  } else if (result.scopeChanged) {
    await rpcApplyScope({
      ownerId,
      jobId,
      expectedScopeRevision: body.expectedScopeRevision,
      nextState: result.state,
      eventType: result.eventType === 'source_added' ? 'source_added' : 'scope_updated',
      summary: SUMMARIES[body.action],
      compiled: false,
    });
  }
  // Nothing changed -> no write, no event, same revisions (idempotent).

  return getJobDTO(ownerId, jobId);
}
