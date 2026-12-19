import { beforeEach, describe, expect, it, vi } from 'vitest';
import fixture from './bloom-salon.json';
import { AppError } from '../src/lib/backend/errors';
const mocks = vi.hoisted(() => ({ snapshot: vi.fn(), rpc: vi.fn(), revisionConflict: vi.fn(), buildDto: vi.fn(), compile: vi.fn(), getDto: vi.fn(), hash: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('../src/lib/backend/repository', () => ({ loadOwnedSnapshot: mocks.snapshot, rpcPublishNext: mocks.rpc, revisionConflict: mocks.revisionConflict, parseState: (_id: string, raw: unknown) => raw }));
vi.mock('../src/lib/backend/dto', async () => {
  const actual = await vi.importActual<typeof import('../src/lib/backend/dto')>('../src/lib/backend/dto');
  return { ...actual, buildJobDTO: mocks.buildDto, compileState: mocks.compile };
});
vi.mock('../src/lib/backend/jobs', () => ({ getJobDTO: mocks.getDto }));
vi.mock('../src/lib/backend/tokens', () => ({ newToken: () => 'fixed-one-time-token', hashToken: mocks.hash, shareUrl: (token: string) => `https://app.test/q/${token}` }));

import { publishNext } from '../src/lib/backend/clarification';

const ownerId = '00000000-0000-4000-8000-000000000099';
const previousId = fixture.accepted.questionnaires[0].id;
const jobRow = { id: fixture.accepted.id, owner_id: ownerId, title: fixture.accepted.title, scope_revision: fixture.accepted.scopeRevision, doc_revision: fixture.accepted.docRevision, state: fixture.accepted.state, presentation: fixture.accepted.presentation, compiled_at: fixture.accepted.compiledAt, created_at: fixture.accepted.updatedAt, updated_at: fixture.accepted.updatedAt };
const qRow = { id: previousId, job_id: jobRow.id, token_hash: 'b'.repeat(64), scope_revision: fixture.accepted.scopeRevision - 1, questions: [{ ...fixture.publishedQuestion, optionMappings: fixture.publishedQuestion.optionMappings }], revoked_at: null, created_at: fixture.accepted.questionnaires[0].createdAt };
const responseRow = { id: fixture.accepted.responses[0].id, questionnaire_id: previousId, answers: fixture.accepted.responses[0].answers, application_results: fixture.accepted.responses[0].applicationResults, review_state: 'accepted', submitted_at: fixture.accepted.responses[0].submittedAt, reviewed_at: fixture.accepted.responses[0].reviewedAt };
const acceptanceEvent = { id: '00000000-0000-4000-8000-000000000077', job_id: jobRow.id, actor_id: ownerId, actor_kind: 'owner', type: 'response_accepted', summary: 'Response reviewed', payload: { responseId: fixture.accepted.responses[0].id }, scope_revision: fixture.accepted.scopeRevision, doc_revision: fixture.accepted.docRevision, created_at: fixture.accepted.updatedAt };
const input = (selectedTestIds: string[]) => ({ expectedScopeRevision: fixture.accepted.scopeRevision, previousQuestionnaireId: previousId, selectedTestIds, confirmReplace: true as const });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.snapshot.mockResolvedValue({ job: jobRow, questionnaires: [qRow], responses: [responseRow], events: [acceptanceEvent] });
  mocks.buildDto.mockReturnValue(fixture.accepted); mocks.compile.mockReturnValue(fixture.accepted.compile);
  mocks.rpc.mockResolvedValue('00000000-0000-4000-8000-000000000010'); mocks.getDto.mockResolvedValue(fixture.accepted);
  mocks.hash.mockReturnValue('c'.repeat(64));
});

describe('guided atomic publication service', () => {
  it('reconstructs canonical questions, hashes one token, invokes one atomic RPC and returns the one-time URL', async () => {
    const selected = fixture.accepted.state.tests.find((test) => test.key === 'payments.amount')!;
    const result = await publishNext(ownerId, jobRow.id, input([selected.id]));
    expect(result.questionnaireId).toBe('00000000-0000-4000-8000-000000000010');
    expect(result.url).toBe('https://app.test/q/fixed-one-time-token');
    expect(mocks.hash).toHaveBeenCalledWith('fixed-one-time-token');
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith(expect.objectContaining({
      ownerId, jobId: jobRow.id, expectedScopeRevision: fixture.accepted.scopeRevision,
      previousQuestionnaireId: previousId, tokenHash: 'c'.repeat(64),
      questions: [expect.objectContaining({ id: expect.any(String), testIds: [selected.id], wording: selected.clientQuestion, optionMappings: expect.any(Object) })],
    }));
    expect(JSON.stringify(mocks.rpc.mock.calls)).not.toContain('fixed-one-time-token');
  });
  it('requires acceptance provenance tied to this response and current resulting revision', async () => {
    const selectedId = fixture.accepted.state.tests.find((test) => test.key === 'payments.amount')!.id;
    mocks.snapshot.mockResolvedValueOnce({ job: jobRow, questionnaires: [qRow], responses: [responseRow], events: [{ ...acceptanceEvent, payload: { responseId: '00000000-0000-4000-8000-000000000099' } }] });
    await expect(publishNext(ownerId, jobRow.id, input([selectedId]))).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.snapshot.mockResolvedValueOnce({ job: jobRow, questionnaires: [qRow], responses: [responseRow], events: [{ ...acceptanceEvent, scope_revision: fixture.accepted.scopeRevision - 1 }] });
    await expect(publishNext(ownerId, jobRow.id, input([selectedId]))).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('supports three unique eligible tests in one publication', async () => {
    const selected = fixture.accepted.state.tests.filter((test) => test.active && test.state === 'unresolved' && test.owner !== 'freelancer').slice(0, 3);
    const result = await publishNext(ownerId, jobRow.id, input(selected.map((test) => test.id)));
    expect(result.questionnaireId).toBeTruthy();
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc.mock.calls[0][0].questions.map((question: { testIds: string[] }) => question.testIds[0])).toEqual(selected.map((test) => test.id));
  });
  it('accepts eligible tests outside the prioritized recommendation subset', async () => {
    const eligible = fixture.accepted.state.tests.filter((test) => test.active && test.state === 'unresolved' && test.owner !== 'freelancer');
    const tail = eligible.at(-1)!;
    const result = await publishNext(ownerId, jobRow.id, input([tail.id]));
    expect(result.questionnaireId).toBeTruthy();
    expect(mocks.rpc.mock.calls[0][0].questions[0].testIds).toEqual([tail.id]);
  });
  it('rejects stale revision, missing/foreign/current lifecycle failures and invalid selected tests without RPC', async () => {
    await expect(publishNext(ownerId, jobRow.id, input(['bad-id']))).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(publishNext(ownerId, jobRow.id, { ...input([fixture.accepted.state.tests.find((t) => t.active && t.state === 'unresolved')!.id]), confirmReplace: false } as never)).rejects.toBeDefined();
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.snapshot.mockResolvedValueOnce({ job: { ...jobRow, scope_revision: 5 }, questionnaires: [qRow], responses: [responseRow], events: [acceptanceEvent] });
    mocks.revisionConflict.mockRejectedValueOnce(new Error('revision conflict'));
    await expect(publishNext(ownerId, jobRow.id, input([fixture.accepted.state.tests.find((t) => t.active && t.state === 'unresolved')!.id]))).rejects.toThrow();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('hides a previous questionnaire that does not belong to the owned job', async () => {
    const foreign = input([fixture.accepted.state.tests.find((test) => test.active && test.state === 'unresolved')!.id]);
    await expect(publishNext(ownerId, jobRow.id, { ...foreign, previousQuestionnaireId: '00000000-0000-4000-8000-000000000098' })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it.each([
    ['no response', [], null],
    ['unreviewed', [qRow], { ...responseRow, review_state: 'submitted' }],
    ['revoked', [{ ...qRow, revoked_at: '2026-12-15T00:00:00Z' }], responseRow],
    ['missing acceptance provenance', [qRow], responseRow],
    ['stale scope', [{ ...qRow, scope_revision: fixture.accepted.scopeRevision - 2 }], responseRow],
  ])('does not publish if previous questionnaire is %s', async (_label, questions, response) => {
    mocks.snapshot.mockResolvedValueOnce({ job: jobRow, questionnaires: questions, responses: response ? [response] : [], events: [] });
    const eligibleId = fixture.accepted.state.tests.find((test) => test.active && test.state === 'unresolved')!.id;
    await expect(publishNext(ownerId, jobRow.id, input([eligibleId]))).rejects.toBeDefined();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('explains post-commit read uncertainty and requires explicit revoke-and-publish recovery', async () => {
    mocks.getDto.mockRejectedValueOnce(new Error('read unavailable'));
    const selectedId = fixture.accepted.state.tests.find((test) => test.key === 'payments.amount')!.id;
    await expect(publishNext(ownerId, jobRow.id, input([selectedId]))).rejects.toMatchObject({ code: 'TEMPORARY_UNAVAILABLE', message: expect.stringContaining('revoke the current link') });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it('does not retry an ambiguous RPC result', async () => {
    mocks.rpc.mockRejectedValueOnce(new AppError('TEMPORARY_UNAVAILABLE'));
    const selectedId = fixture.accepted.state.tests.find((test) => test.key === 'payments.amount')!.id;
    await expect(publishNext(ownerId, jobRow.id, input([selectedId]))).rejects.toThrow();
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
});
