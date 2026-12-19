import { beforeEach, describe, expect, it, vi } from 'vitest';
import fixture from './bloom-salon.json';
import { AppError } from '../src/lib/backend/errors';
const mocks = vi.hoisted(() => ({ owner: vi.fn(), plan: vi.fn(), publish: vi.fn(), connection: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({ connection: mocks.connection, NextResponse: { json: (body: unknown, init?: ResponseInit) => new Response(JSON.stringify(body), init) } }));
vi.mock('@/lib/backend/auth', () => ({ requireOwnerId: mocks.owner }));
vi.mock('@/lib/backend/clarification', () => ({ getClarificationPlan: mocks.plan, publishNext: mocks.publish }));
import { GET } from '../src/app/api/jobs/[id]/clarification/route';
import { POST } from '../src/app/api/jobs/[id]/questions/next/route';

const id = fixture.initial.id;
const owner = '00000000-0000-4000-8000-000000000099';
const plan = { scopeRevision: 0, nextRoundNumber: 1, rounds: [], currentQuestionnaireId: null, currentResponseState: null, canPublishNext: false, recommendations: [] };
const params = Promise.resolve({ id });
const headers = { 'X-BriefReady-Contract': '4.1.2', Origin: 'https://app.test', 'Content-Type': 'application/json' };
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv('APP_URL', 'https://app.test'); mocks.connection.mockResolvedValue(undefined); mocks.owner.mockResolvedValue(owner); mocks.plan.mockResolvedValue(plan); mocks.publish.mockResolvedValue({ job: fixture.accepted, questionnaireId: fixture.accepted.questionnaires[0].id, url: 'https://app.test/q/once' }); });

describe('clarification routes and standard envelopes', () => {
  it('serves an authenticated, no-store clarification plan using the canonical GET contract', async () => {
    const response = await GET(new Request(`https://app.test/api/jobs/${id}/clarification`, { headers }), { params });
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ ok: true, contractVersion: '4.1.2', data: plan });
    expect(mocks.plan).toHaveBeenCalledWith(owner, id);
  });
  it('rejects unauthorized users before plan service access and hides invalid IDs', async () => {
    mocks.owner.mockRejectedValueOnce(new AppError('UNAUTHORIZED'));
    const denied = await GET(new Request(`https://app.test/api/jobs/${id}/clarification`, { headers }), { params });
    expect(denied.status).toBe(401);
    const invalid = await GET(new Request('https://app.test/api/jobs/not-a-uuid/clarification', { headers }), { params: Promise.resolve({ id: 'not-a-uuid' }) });
    expect(invalid.status).toBe(404);
    expect(mocks.plan).not.toHaveBeenCalled();
  });
  it('requires same-origin POST and strict publishNext body, then returns 201', async () => {
    const body = { expectedScopeRevision: 3, previousQuestionnaireId: fixture.accepted.questionnaires[0].id, selectedTestIds: [fixture.accepted.state.tests.find((test) => test.key === 'payments.amount')!.id], confirmReplace: true };
    const response = await POST(new Request(`https://app.test/api/jobs/${id}/questions/next`, { method: 'POST', headers, body: JSON.stringify(body) }), { params });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ ok: true, contractVersion: '4.1.2', data: { questionnaireId: fixture.accepted.questionnaires[0].id, url: 'https://app.test/q/once' } });
    expect(mocks.publish).toHaveBeenCalledWith(owner, id, body);
    const invalid = await POST(new Request(`https://app.test/api/jobs/${id}/questions/next`, { method: 'POST', headers: { ...headers, Origin: 'https://attacker.test' }, body: JSON.stringify(body) }), { params });
    expect(invalid.status).toBe(400);
    expect(mocks.publish).toHaveBeenCalledTimes(1);
  });
  it('validates request and response data using shared schemas', async () => {
    const bad = await POST(new Request(`https://app.test/api/jobs/${id}/questions/next`, { method: 'POST', headers, body: JSON.stringify({ expectedScopeRevision: 3, previousQuestionnaireId: fixture.accepted.questionnaires[0].id, selectedTestIds: [], confirmReplace: true }) }), { params });
    expect(bad.status).toBe(400);
    mocks.plan.mockResolvedValueOnce({ ...plan, unexpected: true });
    const badResult = await GET(new Request(`https://app.test/api/jobs/${id}/clarification`, { headers }), { params });
    expect(badResult.status).toBe(500);
  });
});
