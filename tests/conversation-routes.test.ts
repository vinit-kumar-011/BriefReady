import { beforeEach, describe, expect, it, vi } from 'vitest';
import fixture from './bloom-salon.json';
import { AppError } from '../src/lib/backend/errors';

const mocks = vi.hoisted(() => ({ requireOwnerId: vi.fn(), loadOwnedJobRow: vi.fn(), extract: vi.fn(), importReviewed: vi.fn(), connection: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({
  connection: mocks.connection,
  NextResponse: { json: (body: unknown, init?: ResponseInit) => new Response(JSON.stringify(body), init) },
}));
vi.mock('@/lib/backend/auth', () => ({ requireOwnerId: mocks.requireOwnerId }));
vi.mock('@/lib/backend/repository', () => ({ loadOwnedJobRow: mocks.loadOwnedJobRow }));
vi.mock('@/lib/backend/conversation-extract', () => ({ extractConversationForJob: mocks.extract }));
vi.mock('@/lib/backend/conversation-import', () => ({ importReviewedConversation: mocks.importReviewed }));

import { POST as extractPost } from '../src/app/api/jobs/[id]/conversation/extract/route';
import { POST as importPost } from '../src/app/api/jobs/[id]/conversation/import/route';

const id = '00000000-0000-4000-8000-000000000001';
const ownerId = '00000000-0000-4000-8000-000000000002';
const params = Promise.resolve({ id });
const headers = { 'X-BriefReady-Contract': '4.1.2', Origin: 'https://briefready.test', 'Content-Type': 'application/json' };
const draft = { scopeRevision: 0, segments: [{ speaker: 'unknown', text: 'hello', uncertain: true }], notices: [] };
const receipt = { job: fixture.initial, importedSourceIds: [id] };
function request(body: unknown, extraHeaders: Record<string, string> = {}) {
  return new Request('https://briefready.test/api/jobs/' + id + '/conversation/extract', { method: 'POST', headers: { ...headers, ...extraHeaders }, body: JSON.stringify(body) });
}

describe('Conversation API route security and envelopes', () => {
  beforeEach(() => {
    vi.stubEnv('APP_URL', 'https://briefready.test');
    vi.clearAllMocks();
    mocks.connection.mockResolvedValue(undefined);
    mocks.requireOwnerId.mockResolvedValue(ownerId);
    mocks.loadOwnedJobRow.mockResolvedValue({ id, owner_id: ownerId });
    mocks.extract.mockResolvedValue(draft);
    mocks.importReviewed.mockResolvedValue(receipt);
  });

  it('authenticates and checks the owned job before accepting the large extraction body', async () => {
    const response = await extractPost(request({ expectedScopeRevision: 0, mimeType: 'image/png', imageBase64: 'A'.repeat(70_000), consent: true }), { params });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, contractVersion: '4.1.2', data: draft });
    expect(mocks.requireOwnerId).toHaveBeenCalledTimes(1);
    expect(mocks.loadOwnedJobRow).toHaveBeenCalledWith(ownerId, id);
    expect(mocks.extract).toHaveBeenCalledTimes(1);
  });

  it('returns generic auth/not-found errors without invoking extraction', async () => {
    mocks.requireOwnerId.mockRejectedValueOnce(new AppError('UNAUTHORIZED'));
    const unauthenticated = await extractPost(request({}), { params });
    expect(unauthenticated.status).toBe(401);
    expect(mocks.loadOwnedJobRow).not.toHaveBeenCalled();
    expect(mocks.extract).not.toHaveBeenCalled();

    mocks.requireOwnerId.mockResolvedValueOnce(ownerId);
    mocks.loadOwnedJobRow.mockRejectedValueOnce(new AppError('NOT_FOUND'));
    const foreign = await extractPost(request({}), { params });
    expect(foreign.status).toBe(404);
    expect(await foreign.json()).toMatchObject({ ok: false, error: { code: 'NOT_FOUND', message: 'This item is not available.' } });
    expect(mocks.extract).not.toHaveBeenCalled();
  });

  it('returns generic not-found for an invalid job identifier before the service', async () => {
    const invalid = await extractPost(request({}), { params: Promise.resolve({ id: 'not-a-uuid' }) });
    expect(invalid.status).toBe(404);
    expect(mocks.loadOwnedJobRow).not.toHaveBeenCalled();
    expect(mocks.extract).not.toHaveBeenCalled();
  });

  it('rejects origin or content-type failures before authentication', async () => {
    const origin = await extractPost(request({}, { Origin: 'https://attacker.test' }), { params });
    expect(origin.status).toBe(400);
    expect(mocks.requireOwnerId).not.toHaveBeenCalled();
    const type = await extractPost(request({}, { 'Content-Type': 'text/plain' }), { params });
    expect(type.status).toBe(400);
    expect(mocks.requireOwnerId).not.toHaveBeenCalled();
  });

  it('rejects an oversized base64 field as payload-too-large before service invocation', async () => {
    const response = await extractPost(request({ expectedScopeRevision: 0, mimeType: 'image/png', imageBase64: 'A'.repeat(2_796_205), consent: true }), { params });
    expect(response.status).toBe(413);
    expect(mocks.extract).not.toHaveBeenCalled();
  });

  it('keeps transcript import on the ordinary body cap and validates its standard success envelope', async () => {
    const imported = await importPost(new Request('https://briefready.test', { method: 'POST', headers, body: JSON.stringify({ expectedScopeRevision: 0, segments: [{ speaker: 'client', text: 'hello' }], attest: true }) }), { params });
    expect(imported.status).toBe(200);
    expect(await imported.json()).toEqual({ ok: true, contractVersion: '4.1.2', data: receipt });
    expect(mocks.importReviewed).toHaveBeenCalledTimes(1);
  });
});
