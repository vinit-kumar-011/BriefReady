import { describe, expect, it } from 'vitest';
import fixture from './bloom-salon.json';
import {
  BaselineComparison, BaselineSummary, ClarificationPlan, CreateBaseline,
  DraftSegment, ExtractConversation, ImportConversation, ImportedConversation, JobDTO,
  PublishNext, ReasonCode, Recommendation, RequirementChange, RequirementView, ReviewedSegment,
  SnapshotV1, TestChange, TestView, TranscriptDraft,
} from '../src/lib/contracts/schemas';
import { PLANNED_OPERATIONS, ROUTES, SUCCESS_STATUS, type Operation } from '../src/lib/contracts/protocol';

const job = JobDTO.parse(fixture.initial);
const question = {
  id: fixture.publishedQuestion.id,
  testIds: fixture.publishedQuestion.testIds,
  wording: fixture.publishedQuestion.wording,
  kind: fixture.publishedQuestion.kind,
  options: fixture.publishedQuestion.options,
};
const testView = (test: typeof job.state.tests[number]): TestView => ({
  id: test.id,
  key: test.key,
  question: test.question,
  owner: test.owner,
  active: test.active,
  blocking: test.blocking,
  state: test.state,
  decisionOptionId: test.decision?.optionId ?? null,
  decisionText: test.decision?.text ?? null,
});
const requirementView = (requirement: typeof job.state.requirements[number]): RequirementView => ({
  id: requirement.id,
  title: requirement.title,
  description: requirement.description,
  category: requirement.category,
  featureKey: requirement.featureKey,
  boundaryFlags: requirement.boundaryFlags,
  conflict: requirement.conflict,
  disposition: requirement.disposition,
  status: requirement.status,
  reviewed: requirement.reviewed,
});
const baseline: BaselineSummary = {
  id: '00000000-0000-4000-8000-000000000011', version: 1, label: 'Reviewed baseline',
  scopeRevision: job.scopeRevision, docRevision: job.docRevision, createdAt: job.updatedAt,
  verdict: job.compile.verdict, includedCount: 1, blockersCount: job.compile.blockers.length,
  warningsCount: job.compile.warnings.length,
};
const round = {
  roundNumber: 1, questionnaireId: fixture.published.questionnaires[0].id,
  scopeRevision: job.scopeRevision, status: 'active', responseState: 'submitted', createdAt: job.updatedAt,
};
const recommendation = {
  question, testId: question.testIds[0], reasonCodes: ['open_decision'],
  explanation: 'A required client decision is open.', blocking: true,
};

describe('Round 3 additive shared contracts', () => {
  it('preserves all operation mappings with every baseline route implemented', () => {
    const expected: Record<Exclude<Operation, 'listJobs'|'createJob'|'getJob'|'compile'|'patchJob'|'publish'|'review'|'revoke'|'getQuestionnaire'|'submitQuestionnaire'>, [string, string, number]> = {
      extractConversation: ['POST', '/api/jobs/{id}/conversation/extract', 200],
      importConversation: ['POST', '/api/jobs/{id}/conversation/import', 200],
      getClarificationPlan: ['GET', '/api/jobs/{id}/clarification', 200],
      publishNext: ['POST', '/api/jobs/{id}/questions/next', 201],
      listBaselines: ['GET', '/api/jobs/{id}/baselines', 200],
      createBaseline: ['POST', '/api/jobs/{id}/baselines', 201],
      compareBaseline: ['POST', '/api/jobs/{id}/baselines/compare', 200],
    };
    expect(PLANNED_OPERATIONS).toEqual([]);
    const legacy: [Operation, string, string, number][] = [
      ['listJobs', 'GET', '/api/jobs', 200], ['createJob', 'POST', '/api/jobs', 201], ['getJob', 'GET', '/api/jobs/{id}', 200],
      ['compile', 'POST', '/api/jobs/{id}/compile', 200], ['patchJob', 'PATCH', '/api/jobs/{id}', 200], ['publish', 'POST', '/api/jobs/{id}/questions', 201],
      ['review', 'POST', '/api/jobs/{id}/review', 200], ['revoke', 'POST', '/api/jobs/{id}/revoke', 200], ['getQuestionnaire', 'GET', '/api/q/{token}', 200], ['submitQuestionnaire', 'POST', '/api/q/{token}', 201],
    ];
    for (const [operation, method, route, status] of legacy) {
      expect(ROUTES[operation]).toEqual([method, route]);
      expect(SUCCESS_STATUS[operation]).toBe(status);
    }
    expect(Object.keys(ROUTES)).toHaveLength(17);
    for (const [operation, [method, route, status]] of Object.entries(expected) as [keyof typeof expected, [string, string, number]][]) {
      expect(ROUTES[operation]).toEqual([method, route]);
      expect(SUCCESS_STATUS[operation]).toBe(status);
    }
  });

  it('validates conversation extraction, canonical base64, MIME, consent and strict keys', () => {
    const valid = { expectedScopeRevision: 0, mimeType: 'image/png', imageBase64: 'AAAA', consent: true };
    expect(ExtractConversation.safeParse(valid).success).toBe(true);
    expect(ExtractConversation.safeParse({ ...valid, mimeType: 'image/svg+xml' }).success).toBe(false);
    expect(ExtractConversation.safeParse({ ...valid, imageBase64: 'data:image/png;base64,AAAA' }).success).toBe(false);
    expect(ExtractConversation.safeParse({ ...valid, imageBase64: 'AA==' }).success).toBe(true);
    expect(ExtractConversation.safeParse({ ...valid, imageBase64: 'AB==' }).success).toBe(false);
    expect(ExtractConversation.safeParse({ ...valid, consent: false }).success).toBe(false);
    expect(ExtractConversation.safeParse({ ...valid, unexpected: true }).success).toBe(false);
    expect(ExtractConversation.safeParse({ ...valid, expectedScopeRevision: -1 }).success).toBe(false);
    expect(ExtractConversation.safeParse({ ...valid, imageBase64: 'A'.repeat(2_796_205) }).success).toBe(false);
  });

  it('bounds transcript segments by count, per-segment and combined UTF-16 units', () => {
    const segment = { speaker: 'client', text: 'x' } as const;
    expect(ReviewedSegment.safeParse(segment).success).toBe(true);
    expect(ReviewedSegment.safeParse({ ...segment, speaker: 'agent' }).success).toBe(false);
    expect(ReviewedSegment.safeParse({ ...segment, text: '  ' }).success).toBe(false);
    expect(ReviewedSegment.safeParse({ ...segment, text: 'x'.repeat(2001) }).success).toBe(false);
    expect(DraftSegment.safeParse({ ...segment, uncertain: true }).success).toBe(true);
    expect(DraftSegment.safeParse(segment).success).toBe(false);
    expect(TranscriptDraft.safeParse({ scopeRevision: 1, segments: [], notices: [] }).success).toBe(false);
    expect(TranscriptDraft.safeParse({ scopeRevision: 1, segments: Array(13).fill(segment), notices: [] }).success).toBe(false);
    expect(TranscriptDraft.safeParse({ scopeRevision: 1, segments: [...Array(5).fill(segment), { speaker: 'unknown', text: 'x'.repeat(2001) }], notices: [] }).success).toBe(false);
    expect(TranscriptDraft.safeParse({ scopeRevision: 1, segments: [{ speaker: 'unknown', text: '😀'.repeat(5001) }], notices: [] }).success).toBe(false);
    expect(TranscriptDraft.safeParse({ scopeRevision: 1, segments: [segment], notices: Array(6).fill('note') }).success).toBe(false);
  });

  it('validates attested import and unique ordered source identifiers', () => {
    const valid = { expectedScopeRevision: 1, segments: [{ speaker: 'freelancer', text: 'I will prepare the draft.' }], attest: true };
    expect(ImportConversation.safeParse(valid).success).toBe(true);
    expect(ImportConversation.safeParse({ ...valid, attest: false }).success).toBe(false);
    expect(ImportConversation.safeParse({ ...valid, segments: Array(13).fill(valid.segments[0]) }).success).toBe(false);
    const one = '00000000-0000-4000-8000-000000000021';
    expect(ImportedConversation.safeParse({ job, importedSourceIds: [one] }).success).toBe(true);
    expect(ImportedConversation.safeParse({ job, importedSourceIds: [one, one] }).success).toBe(false);
    expect(ImportedConversation.safeParse({ job, importedSourceIds: [] }).success).toBe(false);
    const tooManyIds = Array.from({ length: 13 }, (_, index) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`);
    expect(ImportedConversation.safeParse({ job, importedSourceIds: tooManyIds }).success).toBe(false);
  });

  it('validates adaptive clarification identities, codes, round state and publish confirmation', () => {
    const validRecommendation = Recommendation.parse(recommendation);
    expect(validRecommendation.reasonCodes).toEqual(['open_decision']);
    expect(Recommendation.safeParse({ ...recommendation, testId: 'invalid' }).success).toBe(false);
    expect(Recommendation.safeParse({ ...recommendation, reasonCodes: [] }).success).toBe(false);
    expect(Recommendation.safeParse({ ...recommendation, reasonCodes: ['open_decision', 'open_decision'] }).success).toBe(false);
    expect(Recommendation.safeParse({ ...recommendation, reasonCodes: ['unknown_reason'] }).success).toBe(false);
    expect(Recommendation.safeParse({ ...recommendation, question: { ...question, testIds: ['00000000-0000-4000-8000-000000000001:project:generic.done'] } }).success).toBe(false);
    expect(ReasonCode.options).toHaveLength(8);
    const plan = { scopeRevision: 1, nextRoundNumber: 2, rounds: [round], currentQuestionnaireId: round.questionnaireId, currentResponseState: 'submitted', canPublishNext: false, recommendations: [recommendation] };
    expect(ClarificationPlan.safeParse(plan).success).toBe(true);
    expect(ClarificationPlan.safeParse({ ...plan, nextRoundNumber: 0 }).success).toBe(false);
    expect(ClarificationPlan.safeParse({ ...plan, rounds: [{ ...round, status: 'pending' }] }).success).toBe(false);
    expect(ClarificationPlan.safeParse({ ...plan, rounds: [{ ...round, responseState: 'pending' }] }).success).toBe(false);
    expect(ClarificationPlan.safeParse({ ...plan, recommendations: Array(4).fill(recommendation) }).success).toBe(false);
    const publish = { expectedScopeRevision: 1, previousQuestionnaireId: round.questionnaireId, selectedTestIds: ['00000000-0000-4000-8000-000000000001:project:generic.done'], confirmReplace: true };
    expect(PublishNext.safeParse(publish).success).toBe(true);
    expect(PublishNext.safeParse({ ...publish, confirmReplace: false }).success).toBe(false);
    expect(PublishNext.safeParse({ ...publish, previousQuestionnaireId: 'bad' }).success).toBe(false);
    expect(PublishNext.safeParse({ ...publish, selectedTestIds: [publish.selectedTestIds[0], publish.selectedTestIds[0]] }).success).toBe(false);
    expect(PublishNext.safeParse({ ...publish, selectedTestIds: Array(4).fill(publish.selectedTestIds[0]) }).success).toBe(false);
  });

  it('validates baseline label, revisions, summary counts and versioned snapshot', () => {
    const create = { expectedScopeRevision: 1, expectedDocRevision: 0, label: 'Client-reviewed working scope', acknowledgeUnresolved: false };
    expect(CreateBaseline.safeParse(create).success).toBe(true);
    expect(CreateBaseline.safeParse({ ...create, label: ' ' }).success).toBe(false);
    expect(CreateBaseline.safeParse({ ...create, label: 'x'.repeat(81) }).success).toBe(false);
    expect(CreateBaseline.safeParse({ ...create, expectedDocRevision: -1 }).success).toBe(false);
    expect(BaselineSummary.safeParse(baseline).success).toBe(true);
    expect(BaselineSummary.safeParse({ ...baseline, version: 0 }).success).toBe(false);
    const snapshot = { snapshotVersion: 1, jobId: job.id, title: job.title, scopeRevision: job.scopeRevision, docRevision: job.docRevision, state: job.state, presentation: job.presentation, compile: job.compile };
    expect(SnapshotV1.safeParse(snapshot).success).toBe(true);
    expect(SnapshotV1.safeParse({ ...snapshot, snapshotVersion: 2 }).success).toBe(false);
    expect(SnapshotV1.safeParse({ ...snapshot, unapproved: true }).success).toBe(false);
    expect(SnapshotV1.safeParse({ ...snapshot, state: { ...snapshot.state, version: 2 } }).success).toBe(false);
  });

  it('enforces requirement change kinds, identity and material field semantics', () => {
    const view = requirementView(job.state.requirements[0]);
    expect(RequirementView.safeParse(view).success).toBe(true);
    expect(RequirementChange.safeParse({ id: view.id, kind: 'added', before: null, after: view, changedFields: [] }).success).toBe(true);
    expect(RequirementChange.safeParse({ id: view.id, kind: 'removed', before: view, after: null, changedFields: [] }).success).toBe(true);
    const changed = { ...view, title: `${view.title} (revised)` };
    expect(RequirementChange.safeParse({ id: view.id, kind: 'modified', before: view, after: changed, changedFields: ['title'] }).success).toBe(true);
    expect(RequirementChange.safeParse({ id: view.id, kind: 'modified', before: view, after: changed, changedFields: [] }).success).toBe(false);
    expect(RequirementChange.safeParse({ id: view.id, kind: 'modified', before: view, after: changed, changedFields: ['description'] }).success).toBe(false);
    expect(RequirementChange.safeParse({ id: view.id, kind: 'added', before: view, after: null, changedFields: [] }).success).toBe(false);
    expect(RequirementChange.safeParse({ id: '00000000-0000-4000-8000-000000000099', kind: 'removed', before: view, after: null, changedFields: [] }).success).toBe(false);
    expect(RequirementChange.safeParse({ id: view.id, kind: 'modified', before: view, after: changed, changedFields: ['title', 'title'] }).success).toBe(false);
    expect(RequirementChange.safeParse({ id: view.id, kind: 'updated', before: view, after: changed, changedFields: ['title'] }).success).toBe(false);
  });

  it('validates redacted test change flags and complete baseline comparison', () => {
    const original = job.state.tests.find((test) => !test.active)!;
    const active = { ...original, active: true, blocking: false, state: 'unresolved' as const };
    const before = testView(original);
    const after = testView(active);
    expect(TestView.safeParse(before).success).toBe(true);
    expect(TestChange.safeParse({ id: before.id, before, after, flags: ['activated'] }).success).toBe(true);
    expect(TestChange.safeParse({ id: before.id, before, after, flags: [] }).success).toBe(false);
    expect(TestChange.safeParse({ id: before.id, before, after, flags: ['activated', 'activated'] }).success).toBe(false);
    expect(TestChange.safeParse({ id: before.id, before, after, flags: ['bogus'] }).success).toBe(false);
    expect(TestChange.safeParse({ id: before.id, before: null, after: null, flags: ['activated'] }).success).toBe(false);
    expect(TestChange.safeParse({ id: 'bad', before, after, flags: ['activated'] }).success).toBe(false);
    const result = { baseline, currentScopeRevision: 2, currentDocRevision: 0, currentVerdict: job.compile.verdict, currentBlockers: job.compile.blockers, currentWarnings: job.compile.warnings, presentationChanged: false, requirementChanges: [], pendingCurrent: [], provenanceChangedIds: [], testChanges: [{ id: before.id, before, after, flags: ['activated'] }], potentialScopeExpansion: false };
    expect(BaselineComparison.safeParse(result).success).toBe(true);
    expect(BaselineComparison.safeParse({ ...result, currentScopeRevision: -1 }).success).toBe(false);
    expect(BaselineComparison.safeParse({ ...result, provenanceChangedIds: [job.id, job.id] }).success).toBe(false);
    expect(BaselineComparison.safeParse({ ...result, unexpectedScore: 100 }).success).toBe(false);
  });
});
