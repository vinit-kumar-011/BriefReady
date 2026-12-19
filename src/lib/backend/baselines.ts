import 'server-only';
import { SnapshotV1, type CreateBaseline as CreateBaselineInput, type CompareBaseline as CompareBaselineInput, type ResultFor } from '@/lib/contracts/schemas';
import { compareBaselineSnapshots } from './baseline-diff';
import { included } from '@/lib/contracts/templates';
import { loadOwnedBaselineForComparison, listOwnedBaselines, loadOwnedSnapshot, parseState, rpcCreateBaseline } from './repository';
import { compileState, buildJobDTO } from './dto';
import { AppError } from './errors';

export async function listBaselines(ownerId: string, jobId: string): Promise<ResultFor<'listBaselines'>> {
  return listOwnedBaselines(ownerId, jobId);
}

export async function createBaseline(ownerId: string, jobId: string, body: CreateBaselineInput): Promise<ResultFor<'createBaseline'>> {
  const snap = await loadOwnedSnapshot(ownerId, jobId);
  if (snap.job.scope_revision !== body.expectedScopeRevision || snap.job.doc_revision !== body.expectedDocRevision) throw new AppError('REVISION_CONFLICT', undefined, { currentScopeRevision: snap.job.scope_revision, currentDocRevision: snap.job.doc_revision });
  const state = parseState(jobId, snap.job.state);
  const compile = compileState(jobId, state);
  const qualifying = state.requirements.some((r) => ['feature','deliverable'].includes(r.category) && included(r));
  const hasUnresolved = compile.verdict !== 'compiled' || state.requirements.some((r) => r.disposition !== 'excluded' && !included(r));
  if (!qualifying || (hasUnresolved && !body.acknowledgeUnresolved)) throw new AppError('INVALID_STATE');
  const dto = buildJobDTO(snap, ownerId);
  const snapshot = SnapshotV1.parse({ snapshotVersion: 1, jobId, title: snap.job.title, scopeRevision: snap.job.scope_revision, docRevision: snap.job.doc_revision, state, presentation: dto.presentation, compile });
  return rpcCreateBaseline({ ownerId, jobId, expectedScopeRevision: body.expectedScopeRevision, expectedDocRevision: body.expectedDocRevision, label: body.label, snapshot });
}

export async function compareBaseline(ownerId: string, jobId: string, body: CompareBaselineInput): Promise<ResultFor<'compareBaseline'>> {
  const {summary,snapshot: historical}=await loadOwnedBaselineForComparison(ownerId,jobId,body.baselineId);
  const snap=await loadOwnedSnapshot(ownerId,jobId);
  if(snap.job.scope_revision!==body.expectedScopeRevision||snap.job.doc_revision!==body.expectedDocRevision) throw new AppError('REVISION_CONFLICT',undefined,{currentScopeRevision:snap.job.scope_revision,currentDocRevision:snap.job.doc_revision});
  const state=parseState(jobId,snap.job.state), compile=compileState(jobId,state), dto=buildJobDTO(snap,ownerId);
  return compareBaselineSnapshots({baseline:summary,before:historical.state,after:state,beforePresentation:historical.presentation,afterPresentation:dto.presentation,currentScopeRevision:snap.job.scope_revision,currentDocRevision:snap.job.doc_revision,currentCompile:compile});
}
