import { CreateBaseline, type BaselineComparison, type BaselineSummary, type Job } from '@/lib/contracts/schemas';
import { included } from '@/lib/contracts/templates';

export function getBaselineEligibility(job: Job) {
  const includedCount = job.state.requirements.filter(included).length;
  const eligible = job.state.requirements.some(r => (r.category === 'feature' || r.category === 'deliverable') && included(r));
  const pendingCount = job.state.requirements.filter(r => r.disposition !== 'excluded' && !included(r)).length;
  const requiresAcknowledgement = job.compile.verdict !== 'compiled' || pendingCount > 0;
  return { eligible, includedCount, pendingCount, requiresAcknowledgement };
}

export type BaselinePreparation = { jobId:string; scopeRevision:number; docRevision:number; unresolvedKey:string; label:string; acknowledge:boolean };
export function baselineConditionKey(job: Job) {
  return JSON.stringify([job.compile.verdict,job.compile.blockers.map(x=>[x.id,x.message]).sort(),job.compile.warnings.map(x=>[x.id,x.message]).sort(),job.state.requirements.filter(r=>r.disposition!=='excluded'&&!included(r)).map(r=>[r.id,r.title,r.disposition,r.status]).sort((a,b)=>a[0].localeCompare(b[0]))]);
}
export function baselinePreparationIsCurrent(prepared:BaselinePreparation,job:Job|null,key:string,ready:boolean,stale:boolean) {
  return !!job && ready && !stale && prepared.jobId===job.id && prepared.scopeRevision===job.scopeRevision && prepared.docRevision===job.docRevision && prepared.unresolvedKey===key;
}
export function createBaselineRequest(prepared:BaselinePreparation) {
  return CreateBaseline.parse({expectedScopeRevision:prepared.scopeRevision,expectedDocRevision:prepared.docRevision,label:prepared.label,acknowledgeUnresolved:prepared.acknowledge});
}
export function baselineLimitReached(items: readonly BaselineSummary[]) { return items.length >= 20; }

export function comparisonIsFresh(args: {
  result: BaselineComparison | null; scopeRevision: number; docRevision: number;
  selectedBaselineId: string; stale: boolean;
}) {
  const { result, scopeRevision, docRevision, selectedBaselineId, stale } = args;
  return !!result && !stale && result.baseline.id === selectedBaselineId && result.currentScopeRevision === scopeRevision && result.currentDocRevision === docRevision;
}

export function comparisonCounts(result: BaselineComparison) {
  return {
    added: result.requirementChanges.filter(change => change.kind === 'added').length,
    modified: result.requirementChanges.filter(change => change.kind === 'modified').length,
    removed: result.requirementChanges.filter(change => change.kind === 'removed').length,
    pending: result.pendingCurrent.length,
    changedTests: result.testChanges.length,
    provenance: result.provenanceChangedIds.length,
  };
}
