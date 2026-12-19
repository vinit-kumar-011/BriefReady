import { beforeEach, describe, expect, it, vi } from 'vitest';
import fixture from './bloom-salon.json';

const mocks = vi.hoisted(() => ({
  loadOwnedJobRow: vi.fn(), rpcApplyScope: vi.fn(), getJobDTO: vi.fn(), limitAi: vi.fn(), extractConversationDraft: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/backend/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/backend/repository')>();
  return { ...actual, loadOwnedJobRow: mocks.loadOwnedJobRow, rpcApplyScope: mocks.rpcApplyScope };
});
vi.mock('@/lib/backend/jobs', () => ({ getJobDTO: mocks.getJobDTO }));
vi.mock('@/lib/backend/rate-limit', () => ({ limitAi: mocks.limitAi }));
vi.mock('@/lib/ai/gemini', () => ({ GeminiExtractionError: class GeminiExtractionError extends Error { retryable = false; }, extractConversationDraft: mocks.extractConversationDraft }));

import { extractConversationForJob } from '../src/lib/backend/conversation-extract';
import { importReviewedConversation } from '../src/lib/backend/conversation-import';
import { CompileRequest } from '../src/lib/contracts/schemas';
import { AppError } from '../src/lib/backend/errors';

const ownerId = '00000000-0000-4000-8000-000000000099';
const jobId = fixture.initial.id;
const row = (revision = 0) => ({ id: jobId, owner_id: ownerId, title: fixture.initial.title, scope_revision: revision, doc_revision: 0, state: fixture.initial.state, presentation: fixture.initial.presentation, updated_at: fixture.initial.updatedAt, created_at: fixture.initial.updatedAt, compiled_at: null });
function pngBase64() {
  const bytes = Buffer.alloc(33); Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]).copy(bytes);
  bytes.writeUInt32BE(13,8); bytes.write('IHDR',12,'ascii'); bytes.writeUInt32BE(2,16); bytes.writeUInt32BE(2,20); bytes[24]=8; bytes[25]=6;
  return bytes.toString('base64');
}

describe('Conversation Intelligence backend services', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.loadOwnedJobRow.mockResolvedValue(row());
    mocks.rpcApplyScope.mockResolvedValue(1);
    mocks.getJobDTO.mockResolvedValue(fixture.initial);
    mocks.limitAi.mockResolvedValue(undefined);
    mocks.extractConversationDraft.mockResolvedValue({ scopeRevision: 0, segments: [{ speaker: 'unknown', text: 'Can we book?', uncertain: true }], notices: [] });
  });

  it('extracts read-only, uses shared AI budget and attaches the verified current revision', async () => {
    const draft = await extractConversationForJob(ownerId, jobId, { expectedScopeRevision: 0, mimeType: 'image/png', imageBase64: pngBase64(), consent: true });
    expect(draft.scopeRevision).toBe(0);
    expect(mocks.limitAi).toHaveBeenCalledWith(ownerId);
    expect(mocks.extractConversationDraft).toHaveBeenCalledWith(pngBase64(), 'image/png', 0);
    expect(mocks.rpcApplyScope).not.toHaveBeenCalled();
  });

  it('does not invoke Gemini for a foreign job or stale extraction revision', async () => {
    mocks.loadOwnedJobRow.mockRejectedValueOnce(Object.assign(new Error('not found'), { code: 'NOT_FOUND' }));
    await expect(extractConversationForJob(ownerId, jobId, { expectedScopeRevision: 0, mimeType: 'image/png', imageBase64: pngBase64(), consent: true })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    mocks.loadOwnedJobRow.mockResolvedValueOnce(row(4));
    await expect(extractConversationForJob(ownerId, jobId, { expectedScopeRevision: 3, mimeType: 'image/png', imageBase64: pngBase64(), consent: true })).rejects.toMatchObject({ code: 'REVISION_CONFLICT' });
    expect(mocks.extractConversationDraft).not.toHaveBeenCalled();
  });

  it('enforces the shared owner AI rate limit before image/provider work', async () => {
    mocks.limitAi.mockRejectedValueOnce(new AppError('RATE_LIMITED'));
    await expect(extractConversationForJob(ownerId, jobId, { expectedScopeRevision: 0, mimeType: 'image/png', imageBase64: pngBase64(), consent: true })).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    expect(mocks.extractConversationDraft).not.toHaveBeenCalled();
  });

  it('rejects a draft if the project revision changes while Gemini is working', async () => {
    mocks.loadOwnedJobRow.mockResolvedValueOnce(row(2)).mockResolvedValueOnce(row(3));
    mocks.extractConversationDraft.mockResolvedValueOnce({ scopeRevision: 999, segments: [{ speaker: 'unknown', text: 'A statement.', uncertain: true }], notices: [] });
    await expect(extractConversationForJob(ownerId, jobId, { expectedScopeRevision: 2, mimeType: 'image/png', imageBase64: pngBase64(), consent: true })).rejects.toMatchObject({ code: 'ANALYSIS_STALE', extras: { currentScopeRevision: 3 } });
  });

  it('imports all reviewed segments as ordered clarification sources in one atomic scope call', async () => {
    const result = await importReviewedConversation(ownerId, jobId, {
      expectedScopeRevision: 0, attest: true,
      segments: [{ speaker: 'client', text: 'Please add booking.' }, { speaker: 'freelancer', text: 'I will review the details.' }, { speaker: 'unknown', text: 'The date is unclear.' }],
    });
    expect(mocks.rpcApplyScope).toHaveBeenCalledTimes(1);
    const args = mocks.rpcApplyScope.mock.calls[0][0];
    expect(args).toMatchObject({ ownerId, jobId, expectedScopeRevision: 0, eventType: 'source_added', compiled: true });
    expect(args.nextState.sources.slice(-3).map((source: { text: string; speaker: string; kind: string; reviewed: boolean }) => [source.text,source.speaker,source.kind,source.reviewed])).toEqual([
      ['Please add booking.','client','clarification',true], ['I will review the details.','freelancer','clarification',true], ['The date is unclear.','unknown','clarification',true],
    ]);
    expect(new Set(result.importedSourceIds).size).toBe(3);
    expect(args.nextState.sources.slice(0, fixture.initial.state.sources.length)).toEqual(fixture.initial.state.sources);
    expect(CompileRequest.safeParse({ sourceId: result.importedSourceIds[0], expectedScopeRevision: 1 }).success).toBe(true);
    expect(args.nextState.requirements).toEqual(fixture.initial.state.requirements);
    expect(mocks.extractConversationDraft).not.toHaveBeenCalled();
    expect(mocks.limitAi).not.toHaveBeenCalled();
  });

  it('rejects missing attestation, foreign jobs and stale import before writing', async () => {
    await expect(importReviewedConversation(ownerId, jobId, { expectedScopeRevision: 0, attest: false, segments: [{ speaker: 'client', text: 'text' }] })).rejects.toMatchObject({ name: 'ZodError' });
    await expect(importReviewedConversation(ownerId, jobId, { expectedScopeRevision: 0, attest: true, segments: [{ speaker: 'agent', text: 'text' }] })).rejects.toMatchObject({ name: 'ZodError' });
    mocks.loadOwnedJobRow.mockRejectedValueOnce(Object.assign(new Error('not found'), { code: 'NOT_FOUND' }));
    await expect(importReviewedConversation(ownerId, jobId, { expectedScopeRevision: 0, attest: true, segments: [{ speaker: 'client', text: 'text' }] })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    mocks.loadOwnedJobRow.mockResolvedValueOnce(row(1));
    await expect(importReviewedConversation(ownerId, jobId, { expectedScopeRevision: 0, attest: true, segments: [{ speaker: 'client', text: 'text' }] })).rejects.toMatchObject({ code: 'REVISION_CONFLICT' });
    expect(mocks.rpcApplyScope).not.toHaveBeenCalled();
  });

  it('maps failed atomic writes safely without retry', async () => {
    mocks.rpcApplyScope.mockRejectedValueOnce(Object.assign(new Error('database output'), { code: 'INTERNAL' }));
    await expect(importReviewedConversation(ownerId, jobId, { expectedScopeRevision: 0, attest: true, segments: [{ speaker: 'client', text: 'text' }] })).rejects.toMatchObject({ code: 'SOURCE_SAVE_FAILED' });
    expect(mocks.rpcApplyScope).toHaveBeenCalledTimes(1);
  });
});
