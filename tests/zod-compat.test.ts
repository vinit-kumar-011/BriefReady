import { describe, expect, it } from 'vitest';
import fixture from './bloom-salon.json';
import {
  Answer, Answers, CompileRequest, CreateJob, Extraction, Failure, JobDTO, JobState, ReviewRequest,
  PublicForm, RequestSchemas, ResultSchemas, envelope,
} from '../src/lib/contracts/schemas';
import { CONTRACT_VERSION, STATE_VERSION, TEMPLATE_VERSION } from '../src/lib/contracts/protocol';

const validJob = JobDTO.parse(fixture.initial);
const fieldPath = (result: ReturnType<typeof JobDTO.safeParse>) =>
  result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));

describe('Zod compatibility baseline for external contracts', () => {
  it('preserves protocol and state/template versions and accepts stored JobState and JobDTO', () => {
    expect(CONTRACT_VERSION).toBe('4.1.2');
    expect(STATE_VERSION).toBe(1);
    expect(TEMPLATE_VERSION).toBe(1);
    expect(JobState.parse(fixture.initial.state)).toEqual(fixture.initial.state);
    expect(JobDTO.parse(fixture.initial)).toEqual(fixture.initial);
  });

  it('rejects unknown object keys and preserves strict request shape', () => {
    const bad = { text: 'brief', expectedScopeRevision: 0, unexpected: true };
    const parsed = CompileRequest.safeParse(bad);
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(parsed.error.issues.map((x) => x.path)).toContainEqual([]);
    expect(ReviewRequest.safeParse({ expectedScopeRevision: 3, responseId: '00000000-0000-4000-8000-000000000001', action: 'accept' }).success).toBe(true);
    expect(ReviewRequest.safeParse({ expectedScopeRevision: 3, responseId: '00000000-0000-4000-8000-000000000001', action: 'accept', extra: true }).success).toBe(false);
  });

  it('preserves UUID, enum, required, optional, and nullable semantics', () => {
    expect(JobDTO.safeParse({ ...validJob, id: 'not-a-uuid' }).success).toBe(false);
    expect(JobDTO.safeParse({ ...validJob, id: '00000000-0000-4000-8000-000000000001' }).success).toBe(true);
    expect(JobDTO.safeParse({ ...validJob, state: { ...validJob.state, version: 2 } }).success).toBe(false);
    expect(JobDTO.safeParse({ ...validJob, compiledAt: null }).success).toBe(true);
    expect(JobDTO.safeParse({ ...validJob, compiledAt: undefined }).success).toBe(false);
    expect(Answer.safeParse({ questionId: 'a'.repeat(64) }).success).toBe(false);
  });

  it('preserves revision, integer and numeric bounds', () => {
    expect(ReviewRequest.safeParse({ expectedScopeRevision: -1, responseId: '00000000-0000-4000-8000-000000000001', action: 'accept' }).success).toBe(false);
    const invalidEnum = ReviewRequest.safeParse({ expectedScopeRevision: 1, responseId: '00000000-0000-4000-8000-000000000001', action: 'publish' });
    expect(invalidEnum.success).toBe(false);
    if (!invalidEnum.success) expect(invalidEnum.error.issues[0].path).toEqual(['action']);
    const invalidRevision = CompileRequest.safeParse({ text: 'A valid brief', expectedScopeRevision: -1 });
    expect(invalidRevision.success).toBe(false);
    if (!invalidRevision.success) expect(invalidRevision.error.issues[0].path).toEqual(['expectedScopeRevision']);
    expect(CompileRequest.safeParse({ text: 'A valid brief', expectedScopeRevision: 0 }).success).toBe(true);
    expect(CompileRequest.safeParse({ text: 'A valid brief', expectedScopeRevision: 2147483648 }).success).toBe(false);
    expect(CompileRequest.safeParse({ text: 'A valid brief', expectedScopeRevision: 1.5 }).success).toBe(false);
  });

  it('preserves string length and collection size constraints', () => {
    expect(CreateJob.safeParse({ title: '' }).success).toBe(false);
    expect(CreateJob.safeParse({ title: 'x'.repeat(121) }).success).toBe(false);
    expect(PublicForm.safeParse({ displayTitle: 'Title', questions: [] }).success).toBe(false);
    const publicQuestion = fixture.publicForm.questions[0];
    expect(PublicForm.safeParse({ displayTitle: 'Title', questions: [publicQuestion, publicQuestion, publicQuestion, publicQuestion] }).success).toBe(false);
    expect(Answers.safeParse([]).success).toBe(false);
  });

  it('preserves duplicate identifier refinement and source evidence checks', () => {
    const qid = 'a'.repeat(64);
    expect(Answers.safeParse([{ questionId: qid, text: 'yes' }, { questionId: qid, text: 'also' }]).success).toBe(false);
    const state = fixture.initial.state;
    const source = state.sources[0];
    const requirement = state.requirements[0];
    if (requirement.evidence.length) {
      const invalid = { ...state, requirements: [{ ...requirement, evidence: [{ ...requirement.evidence[0], start: -1 }] }, ...state.requirements.slice(1)] };
      expect(JobState.safeParse(invalid).success).toBe(false);
      expect(source.id).toBe(requirement.evidence[0].sourceId);
    }
  });

  it('preserves request/result registry and success/failure envelope semantics', () => {
    expect(RequestSchemas.compile.safeParse({ text: 'A brief', expectedScopeRevision: 1 }).success).toBe(true);
    expect(ResultSchemas.getJob.safeParse(validJob).success).toBe(true);
    const success = envelope(JobDTO).safeParse({ ok: true, contractVersion: '4.1.2', data: validJob });
    expect(success.success).toBe(true);
    expect(Failure.safeParse({ ok: false, contractVersion: '4.1.2', error: { code: 'VALIDATION_ERROR', message: 'Invalid' } }).success).toBe(true);
    expect(fieldPath(JobDTO.safeParse({ ...validJob, id: 'invalid' }))).toContain('id');
  });

  it('preserves public questionnaire and Gemini extraction validation', () => {
    expect(PublicForm.parse(fixture.publicForm)).toEqual(fixture.publicForm);
    expect(Extraction.safeParse({ requirements: [], suggestions: [], diagnostics: [] }).success).toBe(true);
    expect(Extraction.safeParse({ requirements: [{ unexpected: true }], suggestions: [], diagnostics: [] }).success).toBe(false);
  });
});
