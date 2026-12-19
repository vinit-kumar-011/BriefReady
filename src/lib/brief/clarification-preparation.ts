import type { ClarificationPlan, Job } from '@/lib/contracts/schemas';
import { LIMITS } from '@/lib/contracts/protocol';

export type RequestGeneration = { current: number };
export function beginPlanRequest(generation: RequestGeneration): number { return ++generation.current; }
export function isLatestPlanRequest(generation: RequestGeneration, request: number): boolean { return generation.current === request; }

export type PreparedClarification = {
  jobId: string; scopeRevision: number; previousQuestionnaireId: string;
  selectedTestIds: string[]; planIdentity: string; responseIdentity: string;
};
export function clarificationPlanIdentity(plan: ClarificationPlan): string {
  return JSON.stringify({ scopeRevision: plan.scopeRevision, nextRoundNumber: plan.nextRoundNumber,
    currentQuestionnaireId: plan.currentQuestionnaireId, currentResponseState: plan.currentResponseState,
    canPublishNext: plan.canPublishNext, rounds: plan.rounds, recommendations: plan.recommendations });
}
export function clarificationResponseIdentity(job: Job): string {
  const active = job.questionnaires.find((q) => q.status !== 'revoked');
  return JSON.stringify({ questionnaireId: active?.id ?? null, status: active?.status ?? null,
    responses: job.responses.filter((r) => !active || r.questionnaireId === active.id)
      .map((r) => [r.id, r.reviewState, r.stale, r.reviewedAt]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))) });
}
export function createPreparedClarification(job: Job, plan: ClarificationPlan, selectedTestIds: string[]): PreparedClarification | null {
  const currentQuestionnaire = job.questionnaires.find((q) => q.status !== 'revoked');
  if (!plan.canPublishNext || !plan.currentQuestionnaireId || currentQuestionnaire?.id !== plan.currentQuestionnaireId || plan.scopeRevision !== job.scopeRevision || !selectedTestIds.length || selectedTestIds.length > LIMITS.questions ||
    new Set(selectedTestIds).size !== selectedTestIds.length || selectedTestIds.some((id) => !plan.recommendations.some((r) => r.testId === id))) return null;
  return { jobId: job.id, scopeRevision: plan.scopeRevision, previousQuestionnaireId: plan.currentQuestionnaireId,
    selectedTestIds: [...selectedTestIds], planIdentity: clarificationPlanIdentity(plan), responseIdentity: clarificationResponseIdentity(job) };
}
export function preparedClarificationIsCurrent(prepared: PreparedClarification, job: Job, plan: ClarificationPlan, selectedTestIds: string[]): boolean {
  const next = createPreparedClarification(job, plan, selectedTestIds);
  return !!next && prepared.jobId === next.jobId && prepared.scopeRevision === next.scopeRevision &&
    prepared.previousQuestionnaireId === next.previousQuestionnaireId && prepared.planIdentity === next.planIdentity &&
    prepared.responseIdentity === next.responseIdentity && prepared.selectedTestIds.length === selectedTestIds.length &&
    prepared.selectedTestIds.every((id, i) => id === selectedTestIds[i]);
}
