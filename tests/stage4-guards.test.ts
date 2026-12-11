import { describe, expect, it } from 'vitest';
import type { Job } from '@/lib/contracts/schemas';
import { canAcceptResponse, eligibleDecisionSources, isUnlimitedRevisionsOption, liveShareUrl, responseCounts, sourceCanSupportDecision } from '../src/lib/brief/stage4-guards';

// Structural stand-ins used only by these tests. Nothing here ships in the application.
const make = (over: Record<string, unknown>) => ({ state: { sources: [] }, responses: [], questionnaires: [], reviewPreview: null, ...over }) as unknown as Job;
const response = (over: Record<string, unknown>) => ({ id: 'r1', reviewState: 'submitted', stale: false, ...over });
const preview = (responseId: string) => ({ responseId });

describe('sourceCanSupportDecision', () => {
  it('needs reviewed client evidence for client and both owners', () => {
    expect(sourceCanSupportDecision({ owner: 'client' }, { reviewed: true, speaker: 'client' })).toBe(true);
    expect(sourceCanSupportDecision({ owner: 'both' }, { reviewed: true, speaker: 'client' })).toBe(true);
    expect(sourceCanSupportDecision({ owner: 'both' }, { reviewed: true, speaker: 'freelancer' })).toBe(false);
    expect(sourceCanSupportDecision({ owner: 'client' }, { reviewed: false, speaker: 'client' })).toBe(false);
    expect(sourceCanSupportDecision({ owner: 'client' }, { reviewed: true, speaker: 'unknown' })).toBe(false);
  });
  it('needs freelancer evidence for freelancer-owned decisions', () => {
    expect(sourceCanSupportDecision({ owner: 'freelancer' }, { reviewed: true, speaker: 'freelancer' })).toBe(true);
    expect(sourceCanSupportDecision({ owner: 'freelancer' }, { reviewed: true, speaker: 'client' })).toBe(false);
  });
  it('filters a job sources', () => {
    const job = make({ state: { sources: [{ id: 'a', reviewed: true, speaker: 'client' }, { id: 'b', reviewed: false, speaker: 'client' }, { id: 'c', reviewed: true, speaker: 'freelancer' }] } });
    expect(eligibleDecisionSources(job, { owner: 'client' }).map((s) => s.id)).toEqual(['a']);
  });
});

describe('canAcceptResponse', () => {
  it('accepts only a matching, nonstale, submitted response with a server preview', () => {
    expect(canAcceptResponse(make({ responses: [response({})], reviewPreview: preview('r1') }), 'r1')).toBe(true);
    expect(canAcceptResponse(make({ responses: [response({})] }), 'r1')).toBe(false);
    expect(canAcceptResponse(make({ responses: [response({})], reviewPreview: preview('other') }), 'r1')).toBe(false);
    expect(canAcceptResponse(make({ responses: [response({ stale: true })], reviewPreview: preview('r1') }), 'r1')).toBe(false);
    expect(canAcceptResponse(make({ responses: [response({ reviewState: 'accepted' })], reviewPreview: preview('r1') }), 'r1')).toBe(false);
  });
});

describe('liveShareUrl', () => {
  const shared = { questionnaireId: 'q1', url: 'https://example.test/q/x' };
  it('keeps the url only while its questionnaire is active', () => {
    expect(liveShareUrl(make({ questionnaires: [{ id: 'q1', status: 'active', revokedAt: null }] }), shared)).toBe(shared.url);
    expect(liveShareUrl(make({ questionnaires: [{ id: 'q1', status: 'revoked', revokedAt: '2026-01-01T00:00:00Z' }] }), shared)).toBeNull();
    expect(liveShareUrl(make({ questionnaires: [{ id: 'q2', status: 'active', revokedAt: null }] }), shared)).toBeNull();
    expect(liveShareUrl(make({}), null)).toBeNull();
  });
});

describe('responseCounts', () => {
  it('separates actionable submissions from stale history', () => {
    const job = make({ responses: [response({ id: 'a' }), response({ id: 'b', stale: true }), response({ id: 'c', reviewState: 'accepted' })] });
    expect(responseCounts(job)).toEqual({ actionable: 1, stale: 1, reviewed: 1, total: 3 });
  });
});

describe('isUnlimitedRevisionsOption', () => {
  it('flags only the revisions test', () => {
    expect(isUnlimitedRevisionsOption({ key: 'boundary.revisions' }, { id: 'unlimited', label: 'Unlimited revisions' })).toBe(true);
    expect(isUnlimitedRevisionsOption({ key: 'boundary.revisions' }, { id: 'two_rounds', label: 'Two rounds' })).toBe(false);
    expect(isUnlimitedRevisionsOption({ key: 'boundary.support' }, { id: 'unlimited', label: 'Unlimited' })).toBe(false);
  });
});
