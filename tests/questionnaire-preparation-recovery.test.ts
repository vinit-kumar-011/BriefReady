import { describe, expect, it, vi } from 'vitest';
import fixture from './bloom-salon.json';
import { JobDTO, type ClarificationPlan } from '@/lib/contracts/schemas';
import { showNativeDialog } from '@/lib/brief/native-dialog';
import { adaptiveDisabledReason, adaptiveRecommendationTitle, openQuestionnaire, standardPreparationDisabledReason, normalizeQuestionSelection, toggleQuestionSelection } from '@/components/projects/questions/model';

function job() { return structuredClone(JobDTO.parse(fixture.accepted)); }

describe('questionnaire preparation recovery', () => {
  it('keeps standard preparation available after a revoked unanswered questionnaire, independently of adaptive eligibility', () => {
    const value = job();
    value.questionnaires = value.questionnaires.map((questionnaire) => ({ ...questionnaire, status: 'revoked', revokedAt: value.updatedAt }));
    value.responses = [];
    expect(openQuestionnaire(value)).toBeNull();
    // A false adaptive publication flag does not participate in this standard workflow selector.
    expect(standardPreparationDisabledReason(value, true, false, 5, false)).toBe('');
  });

  it('keeps an active questionnaire, no eligible questions, read-only, busy, stale, and unavailable states distinct', () => {
    const value = job();
    expect(standardPreparationDisabledReason(value, true, false, 5, false)).toMatch(/already open/i);
    value.questionnaires = value.questionnaires.map((questionnaire) => ({ ...questionnaire, status: 'revoked', revokedAt: value.updatedAt }));
    expect(standardPreparationDisabledReason(value, true, false, 0, false)).toMatch(/No client-eligible/i);
    expect(standardPreparationDisabledReason(value, false, false, 5, false)).toMatch(/read-only/i);
    expect(standardPreparationDisabledReason(value, true, true, 5, false)).toMatch(/in progress/i);
    expect(standardPreparationDisabledReason(value, true, false, 5, true)).toMatch(/stale/i);
    expect(standardPreparationDisabledReason(value, false, false, 5, false, false, 3)).toMatch(/rate limit/i);
    expect(standardPreparationDisabledReason(value, false, false, 5, false, true)).toMatch(/paused until a successful refresh/i);
    expect(standardPreparationDisabledReason(null, false, false, 5, false)).toMatch(/unavailable/i);
  });

  it('allows standard preparation with eligible decisions regardless of failed compile status', () => {
    const value = job();
    value.compile.verdict = 'failed';
    value.questionnaires = value.questionnaires.map((questionnaire) => ({ ...questionnaire, status: 'revoked', revokedAt: value.updatedAt }));
    expect(standardPreparationDisabledReason(value, true, false, 5, false)).toBe('');
  });

  it('explains adaptive ineligibility without treating a revoked history as standard-preparation ineligibility', () => {
    const value = job();
    const plan: ClarificationPlan = { scopeRevision: value.scopeRevision, nextRoundNumber: 2, rounds: [], currentQuestionnaireId: null, currentResponseState: null, canPublishNext: false, recommendations: [] };
    expect(adaptiveDisabledReason(plan, value)).toMatch(/no current questionnaire/i);
    expect(standardPreparationDisabledReason(value, true, false, 5, false)).toMatch(/already open/i);
    const noCurrent = { ...value, questionnaires: value.questionnaires.map((questionnaire) => ({ ...questionnaire, status: 'revoked' as const, revokedAt: value.updatedAt })), responses: [] };
    expect(standardPreparationDisabledReason(noCurrent, true, false, 5, false)).toBe('');
    const submitted = { ...plan, currentQuestionnaireId: value.questionnaires[0].id, currentResponseState: 'submitted' as const };
    expect(adaptiveDisabledReason(submitted, value)).toMatch(/review the submitted response/i);
  });

  it('normalizes obsolete and duplicate selections, caps selection, and still permits deselection at the cap', () => {
    const ids = ['t1', 't2', 't3', 't4'];
    expect(toggleQuestionSelection([], 't1', ids)).toEqual(['t1']);
    expect(toggleQuestionSelection(['t1'], 't2', ids)).toEqual(['t1', 't2']);
    expect(normalizeQuestionSelection(['obsolete', 't1', 't1', 't2', 't3', 't4'], ids)).toEqual(['t1', 't2', 't3']);
    expect(toggleQuestionSelection(['t1', 't2', 't3'], 't4', ids)).toEqual(['t1', 't2', 't3']);
    expect(toggleQuestionSelection(['t1', 't2', 't3'], 't2', ids)).toEqual(['t1', 't3']);
    expect(toggleQuestionSelection(['t1'], 'obsolete', ids)).toEqual(['t1']);
  });

  it('uses canonical human wording for presentation without changing the stable publication ID', () => {
    const id = '00000000-0000-4000-8000-000000000001:project:generic.deadline';
    const wording = 'What date do you need the project ready?';
    expect(adaptiveRecommendationTitle(wording)).toBe(wording);
    expect(adaptiveRecommendationTitle('  ')).toBe('Clarification question');
    expect(id).toContain(':generic.deadline'); // the identifier remains available for payload/technical detail
    expect(adaptiveRecommendationTitle(wording)).not.toContain(id);
  });

  it('keeps the native dialog open when React replays effect setup in development', () => {
    const showModal = vi.fn(function (this: { open: boolean }) { this.open = true; });
    const dialog = { isConnected: true, open: false, showModal };
    showNativeDialog(dialog);
    showNativeDialog(dialog); // Strict Mode effect setup replay
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(true);
  });
});
