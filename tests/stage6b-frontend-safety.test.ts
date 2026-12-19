import { describe, expect, it } from 'vitest';
import fixture from './bloom-salon.json';
import { JobDTO, type ClarificationPlan } from '../src/lib/contracts/schemas';
import { beginPlanRequest, createPreparedClarification, isLatestPlanRequest, preparedClarificationIsCurrent } from '../src/lib/brief/clarification-preparation';
import { amendmentConfirmationIdentity, materialRequirementChanges, makeAmendmentRequest } from '../src/lib/brief/amendments';

const job = () => structuredClone(JobDTO.parse(fixture.accepted));
function plan(j = job(), overrides: Partial<ClarificationPlan> = {}): ClarificationPlan {
  const id = j.state.tests.find((t) => t.active && t.state === 'unresolved')!.id;
  const question = { id: 'a'.repeat(64), testIds: [id], wording: 'Clarify this decision?', kind: 'text' as const, options: [] };
  const qid = j.questionnaires[0]?.id ?? '00000000-0000-4000-8000-000000000061';
  return { scopeRevision: j.scopeRevision, nextRoundNumber: 2, rounds: [{ roundNumber: 1, questionnaireId: qid, scopeRevision: j.scopeRevision, status: 'answered', responseState: 'accepted', createdAt: j.updatedAt }], currentQuestionnaireId: qid, currentResponseState: 'accepted', canPublishNext: true, recommendations: [{ question, testId: id, reasonCodes: ['open_decision'], explanation: 'Still needs a decision.', blocking: true }], ...overrides };
}

describe('Stage 6B frontend safety logic', () => {
  it('requires amendment intent and sends the exact target and expected revision', () => {
    const j = job(), r = j.state.requirements[0];
    const req = makeAmendmentRequest({ expectedScopeRevision: j.scopeRevision, requirementId: r.id,
      values: { title: r.title + ' revised', description: r.description, category: 'deliverable', featureKey: r.featureKey, boundaryFlags: r.boundaryFlags, conflict: r.conflict },
      status: r.status, disposition: r.disposition, evidence: r.evidence });
    expect(req).toMatchObject({ action: 'reviewRequirement', requirementId: r.id, expectedScopeRevision: j.scopeRevision, amendment: true, category: 'deliverable' });
  });

  it('invalidates amendment confirmation identity when material fields, evidence or revision changes', () => {
    const j = job(), r = j.state.requirements[0];
    const base = { title: r.title, description: r.description, category: r.category, featureKey: r.featureKey, boundaryFlags: r.boundaryFlags, conflict: r.conflict };
    expect(materialRequirementChanges(base, { ...base, description: 'New content' })).toHaveLength(1);
    expect(materialRequirementChanges(base, { ...base, category: 'date' })).toHaveLength(1);
    expect(materialRequirementChanges(base, { ...base, boundaryFlags: [...base.boundaryFlags].reverse() })).toHaveLength(0);
    const evidence = r.evidence;
    const token = amendmentConfirmationIdentity(j.id, j.scopeRevision, r.id, r, { ...base, description: 'Changed' }, evidence);
    expect(amendmentConfirmationIdentity(j.id, j.scopeRevision, r.id, r, { ...base, description: 'Changed again' }, evidence)).not.toBe(token);
    const changedEvidence = evidence.map((e) => ({ ...e, quote: e.quote + ' revised' }));
    expect(amendmentConfirmationIdentity(j.id, j.scopeRevision, r.id, r, { ...base, description: 'Changed' }, changedEvidence)).not.toBe(token);
    expect(amendmentConfirmationIdentity(j.id, j.scopeRevision + 1, r.id, r, { ...base, description: 'Changed' }, evidence)).not.toBe(token);
  });

  it('invalidates prepared clarification on IDs, selection, plan, scope, questionnaire, response or eligibility changes', () => {
    const j = job(), p = plan(j), ids = [p.recommendations[0].testId];
    const prepared = createPreparedClarification(j, p, ids)!;
    expect(preparedClarificationIsCurrent(prepared, j, p, ids)).toBe(true);
    expect(preparedClarificationIsCurrent(prepared, j, p, ['different-test'])).toBe(false);
    expect(preparedClarificationIsCurrent(prepared, { ...j, id: '00000000-0000-4000-8000-000000000077' }, p, ids)).toBe(false);
    expect(preparedClarificationIsCurrent(prepared, j, { ...p, scopeRevision: p.scopeRevision + 1 }, ids)).toBe(false);
    const otherQuestionnaire = { ...p, currentQuestionnaireId: '00000000-0000-4000-8000-000000000078' };
    expect(preparedClarificationIsCurrent(prepared, j, otherQuestionnaire, ids)).toBe(false);
    expect(createPreparedClarification(j, otherQuestionnaire, ids)).toBeNull();
    expect(preparedClarificationIsCurrent(prepared, j, { ...p, currentResponseState: 'reopened' }, ids)).toBe(false);
    const responseJob = JobDTO.parse(fixture.accepted), responsePlan = plan(responseJob);
    const responseIds = [responsePlan.recommendations[0].testId];
    const responsePrepared = createPreparedClarification(responseJob, responsePlan, responseIds)!;
    const responseMoved = structuredClone(responseJob);
    if (responseMoved.responses[0]) { responseMoved.responses[0].reviewState = 'reopened'; responseMoved.responses[0].reviewedAt = responseJob.updatedAt; }
    expect(preparedClarificationIsCurrent(responsePrepared, responseMoved, responsePlan, responseIds)).toBe(false);
    expect(preparedClarificationIsCurrent(prepared, j, { ...p, canPublishNext: false }, ids)).toBe(false);
    expect(createPreparedClarification(j, p, ['not-recommended'])).toBeNull();
  });

  it('ignores out-of-order clarification plan responses', () => {
    const generation = { current: 0 };
    const older = beginPlanRequest(generation);
    const newer = beginPlanRequest(generation);
    expect(isLatestPlanRequest(generation, older)).toBe(false);
    expect(isLatestPlanRequest(generation, newer)).toBe(true);
  });

  it('does not permit an empty/duplicate or over-limit selection to prepare', () => {
    const j = job(), p = plan(j), id = p.recommendations[0].testId;
    expect(createPreparedClarification(j, p, [])).toBeNull();
    expect(createPreparedClarification(j, p, [id, id])).toBeNull();
    expect(createPreparedClarification(j, { ...p, recommendations: [p.recommendations[0], ...p.recommendations, ...p.recommendations] }, [id, id, id, id])).toBeNull();
  });
});
