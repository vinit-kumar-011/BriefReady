import type { ClarificationPlan, Job } from '@/lib/contracts/schemas';
import { LIMITS } from '@/lib/contracts/protocol';

export type Question = Job['compile']['manualQuestions'][number];
export type Test = Job['state']['tests'][number];
export type Questionnaire = Job['questionnaires'][number];
export type ClientResponse = Job['responses'][number];
export type Item = { test: Test; question: Question | null; state: string; recommended: boolean; clientEligible: boolean; requirement: string | null };

export const DASH = '\u2014';
export const OWNER = { client: 'Client', freelancer: 'You (freelancer)', both: 'Client or you' } as const;
export const REVIEW = { submitted: 'Awaiting review', accepted: 'Accepted', reopened: 'Dismissed (reopened)' } as const;
export const words = (s: string) => s.replace(/[._]/g, ' ');
export const byNewest = <T extends { createdAt: string }>(a: T, b: T) => Date.parse(b.createdAt) - Date.parse(a.createdAt);
export const chip = 'rounded-full bg-lavenderSoft px-2 py-0.5 text-xs font-semibold text-primary-dark';
export const subtle = 'min-h-11 text-sm font-semibold text-primary underline disabled:opacity-50 disabled:no-underline';

// Display routing only. Order comes from the server (nextQuestions, then manualQuestions); nothing is ranked or generated here.
export function routeDecisions(job: Job): Item[] {
  const tests = new Map(job.state.tests.map((t) => [t.id, t]));
  const recommended = new Set(job.compile.nextQuestions.map((q) => q.testIds[0]));
  const seen = new Set<string>();
  const items: Item[] = [];
  const add = (test: Test, question: Question | null) => {
    if (seen.has(test.id)) return;
    seen.add(test.id);
    const state = job.effectiveTestStates[test.id] ?? test.state;
    if (!test.active || (state !== 'unresolved' && state !== 'submitted')) return;
    items.push({
      test, question, state, recommended: recommended.has(test.id),
      clientEligible: !!question && state === 'unresolved' && test.owner !== 'freelancer' && test.clientQuestion !== null,
      requirement: job.state.requirements.find((r) => r.id === test.requirementId)?.title ?? null,
    });
  };
  for (const q of [...job.compile.nextQuestions, ...job.compile.manualQuestions]) { const t = tests.get(q.testIds[0]); if (t) add(t, q); }
  for (const t of job.state.tests) add(t, null);
  return items;
}

export const openQuestionnaire = (job: Job) => [...job.questionnaires].filter((q) => q.status !== 'revoked').sort(byNewest)[0] ?? null;

// Standard preparation is intentionally independent from adaptive next-round eligibility.
export function standardPreparationDisabledReason(job: Job | null, canWrite: boolean, busy: boolean, eligibleCount: number, stale: boolean, blocked = false, wait = 0) {
  if (!job) return 'Project data is unavailable. Refresh before preparing questions.';
  if (stale) return 'This project snapshot is stale. Refresh before preparing questions.';
  if (busy) return 'A project update is in progress. Wait for it to finish.';
  if (wait > 0) return `A rate limit is active. Try again in ${wait} seconds.`;
  if (blocked) return 'Project writes are paused until a successful refresh confirms the current state.';
  if (!canWrite) return 'This project is read-only.';
  if (openQuestionnaire(job)) return 'A questionnaire is already open. Revoke it before preparing another.';
  if (!eligibleCount) return 'No client-eligible questions are available right now.';
  return '';
}

export function adaptiveRecommendationTitle(wording: string) {
  return wording.trim() || 'Clarification question';
}

export function normalizeQuestionSelection(selected: string[], eligibleIds: string[]) {
  const eligible = new Set(eligibleIds);
  const seen = new Set<string>();
  return selected.filter((id) => {
    if (!eligible.has(id) || seen.has(id) || seen.size >= LIMITS.questions) return false;
    seen.add(id);
    return true;
  });
}

export function toggleQuestionSelection(selected: string[], id: string, eligibleIds: string[]) {
  const live = normalizeQuestionSelection(selected, eligibleIds);
  return live.includes(id) ? live.filter((selectedId) => selectedId !== id) : live.length >= LIMITS.questions || !eligibleIds.includes(id) ? live : [...live, id];
}

export function adaptiveDisabledReason(plan: ClarificationPlan, job: Job) {
  if (plan.canPublishNext) return '';
  if (plan.scopeRevision !== job.scopeRevision) return 'The clarification plan is for an older scope revision. Refresh the project and plan.';
  if (!plan.currentQuestionnaireId) return 'There is no current questionnaire to replace. Use standard preparation if client-eligible questions are available.';
  if (plan.currentResponseState === 'submitted') return 'Review the submitted response before preparing a replacement round.';
  if (plan.currentResponseState !== 'accepted' && plan.currentResponseState !== 'reopened') return 'A replacement requires a current questionnaire with a reviewed response. Standard preparation is a separate workflow.';
  if (!plan.recommendations.length) return 'The compiler has no eligible recommendations for another round. Standard preparation remains a separate workflow when available.';
  return 'The current questionnaire lifecycle does not permit a replacement right now.';
}