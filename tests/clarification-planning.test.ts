import { describe, expect, it } from 'vitest';
import { JobState } from '../src/lib/contracts/schemas';
import { deriveTests } from '../src/lib/contracts/templates';
import { createClarificationPlan, canonicalQuestionsForSelectedTests } from '../src/lib/compiler/round3/clarification';
import type { QuestionnaireRow, ResponseRow } from '../src/lib/backend/repository';
import fixture from './bloom-salon.json';

const q = (id: string, at: string, revision = 0, revoked: string | null = null) => ({
  id, job_id: fixture.jobId, token_hash: 'a'.repeat(64), scope_revision: revision, questions: [fixture.publishedQuestion], revoked_at: revoked, created_at: at,
}) as QuestionnaireRow;
const r = (questionnaireId: string, reviewState: 'submitted'|'accepted'|'reopened') => ({
  id: `${questionnaireId.slice(0, 8)}-0000-4000-8000-000000000001`, questionnaire_id: questionnaireId,
  answers: [], application_results: [], review_state: reviewState, submitted_at: '2026-12-01T00:00:00.000Z', reviewed_at: null,
}) as ResponseRow;
const initialState = JobState.parse(fixture.initial.state);
const acceptedState = JobState.parse(fixture.accepted.state);
const plan = (questionnaires: QuestionnaireRow[] = [], responses: ResponseRow[] = [], state = initialState) => createClarificationPlan({ jobId: fixture.jobId, scopeRevision: 0, state, questionnaires, responses });

describe('deterministic clarification planning', () => {
  it('returns no publication history and canonical top-three question order', () => {
    const result = plan();
    expect(result.rounds).toEqual([]);
    expect(result.nextRoundNumber).toBe(1);
    expect(result.recommendations).toHaveLength(3);
    expect(result.recommendations.map((item) => item.testId)).toEqual(result.recommendations.map((item) => item.question.testIds[0]));
    expect(result.recommendations[0].testId).toBe(fixture.initial.state.tests.find((test) => test.key === 'generic.deliverables')?.id);
  });
  it('sorts history by creation then questionnaire UUID and retains revoked rounds', () => {
    const first = q('00000000-0000-4000-8000-000000000009', '2026-12-01T00:00:00.000Z', 0, '2026-12-04T00:00:00.000Z');
    const second = q('00000000-0000-4000-8000-000000000002', '2026-12-01T00:00:00.000Z', 0, '2026-12-03T00:00:00.000Z');
    const later = q('00000000-0000-4000-8000-000000000003', '2026-12-02T00:00:00.000Z');
    const result = plan([later, first, second], [r(second.id, 'submitted')]);
    expect(result.rounds.map((round) => round.questionnaireId)).toEqual([second.id, first.id, later.id]);
    expect(result.rounds.map((round) => round.roundNumber)).toEqual([1, 2, 3]);
    expect(result.rounds[1].status).toBe('revoked');
    expect(result.rounds[0].responseState).toBe('submitted');
    expect(result.nextRoundNumber).toBe(4);
  });
  it.each(['submitted','accepted','reopened'] as const)('allows guided next only for terminal reviewed state: %s', (reviewState) => {
    const current = q('00000000-0000-4000-8000-000000000004', '2026-12-02T00:00:00.000Z');
    const result = plan([current], [r(current.id, reviewState)]);
    expect(result.currentQuestionnaireId).toBe(current.id);
    expect(result.currentResponseState).toBe(reviewState);
    expect(result.canPublishNext).toBe(reviewState === 'accepted' || reviewState === 'reopened');
  });
  it('does not guide publication without a response, with revoked current link, or from stale-scope link', () => {
    const current = q('00000000-0000-4000-8000-000000000005', '2026-12-02T00:00:00.000Z');
    expect(plan([current]).canPublishNext).toBe(false);
    expect(plan([q(current.id, current.created_at, 0, '2026-12-03T00:00:00.000Z')], [r(current.id, 'accepted')]).canPublishNext).toBe(false);
    expect(plan([q(current.id, current.created_at, 3)], [r(current.id, 'accepted')]).canPublishNext).toBe(false);
  });
  it('excludes freelancer-only recommendations and preserves true reason evidence', () => {
    const result = plan([], [], acceptedState);
    expect(result.recommendations.every((item) => item.testId !== fixture.accepted.state.tests.find((test) => test.key === 'payments.provider')?.id)).toBe(true);
    const payment = result.recommendations.find((item) => item.testId === fixture.accepted.state.tests.find((test) => test.key === 'payments.amount')?.id);
    if (payment) expect(payment.reasonCodes).toContain('online_payment_selected');
    expect(result.recommendations.every((item) => item.explanation.length > 0)).toBe(true);
  });
  it('demonstrates the real booking-payment dependency and the non-online and explicit-payment branches', () => {
    const afterReview = deriveTests(fixture.jobId, acceptedState);
    const bookingDecision = afterReview.tests.find((test) => test.key === 'booking.payment')!;
    expect(bookingDecision.state).toBe('resolved');
    expect(bookingDecision.decision?.optionId).toBe('online');
    expect(bookingDecision.id).toBe(acceptedState.tests.find((test) => test.key === 'booking.payment')?.id);
    expect(bookingDecision.dependencySignature).toBe(acceptedState.tests.find((test) => test.key === 'booking.payment')?.dependencySignature);
    expect(bookingDecision.state).toBe('resolved');
    for (const key of ['payments.amount','payments.refund','payments.failure']) expect(afterReview.tests.find((test) => test.key === key)?.active).toBe(true);
    const followups = plan([], [], afterReview);
    expect(followups.recommendations.some((item) => item.reasonCodes.includes('online_payment_selected'))).toBe(true);
    const offline = structuredClone(acceptedState);
    const offlineDecision = offline.tests.find((test) => test.key === 'booking.payment')!;
    offlineDecision.decision = { ...offlineDecision.decision!, optionId: 'at_salon', text: 'At the salon' };
    offline.sources.find((source) => source.id === offlineDecision.decision!.sourceId)!.text = `Question: ${offlineDecision.question}\nAnswer: At the salon`;
    const offlineState = deriveTests(fixture.jobId, offline);
    expect(offlineState.tests.filter((test) => test.key.startsWith('payments.') && test.active)).toHaveLength(0);
    const explicitPayment = structuredClone(offline);
    explicitPayment.requirements.find((requirement) => requirement.featureKey === null)!.featureKey = 'payments';
    const explicitState = deriveTests(fixture.jobId, explicitPayment);
    expect(explicitState.tests.find((test) => test.key === 'payments.amount')?.active).toBe(true);
    const explicitPlan = plan([], [], explicitState);
    expect(explicitPlan.recommendations.find((item) => item.testId === explicitState.tests.find((test) => test.key === 'payments.amount')?.id)?.reasonCodes).toContain('explicit_payment_requirement');
  });
  it('reconstructs eligible questions by canonical test identities, including eligible tests outside top three', () => {
    const state = acceptedState;
    const eligible = state.tests.filter((test) => test.active && test.state === 'unresolved' && test.owner !== 'freelancer');
    expect(eligible.length).toBeGreaterThan(3);
    const selected = canonicalQuestionsForSelectedTests(fixture.jobId, state, eligible.slice(-1).map((test) => test.id));
    expect(selected.questions[0].testIds).toEqual([eligible.at(-1)?.id]);
    expect(() => canonicalQuestionsForSelectedTests(fixture.jobId, state, [eligible[0].id, eligible[0].id])).toThrow();
    expect(() => canonicalQuestionsForSelectedTests(fixture.jobId, state, ['invented:test:identity'])).toThrow();
  });
});
