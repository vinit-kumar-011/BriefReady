import type { Job } from '@/lib/contracts/schemas';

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