import { describe, expect, it } from 'vitest';
import type { Job } from '@/lib/contracts/schemas';
import { projectGuidance } from '@/lib/dashboard/project-guidance';

function job(overrides: Record<string, unknown> = {}) {
  return {
    compiledAt: null,
    compile: { verdict: 'failed' },
    state: { sources: [] },
    responses: [],
    ...overrides,
  } as unknown as Job;
}

describe('projectGuidance', () => {
  it('does not describe unavailable project data as empty', () => {
    expect(projectGuidance(null)).toEqual({ tab: null, action: null, why: 'Project details are not available yet.' });
  });
  it('directs response review before other work', () => {
    expect(projectGuidance(job({ responses: [{ reviewState: 'submitted' }], state: { sources: [{}] } })).tab).toBe('questions');
  });
  it('offers capture when loaded state has no sources', () => {
    expect(projectGuidance(job()).tab).toBe('sources');
  });
  it('sends uncompiled and non-passing scopes to review', () => {
    expect(projectGuidance(job({ state: { sources: [{}] } })).tab).toBe('compile');
    expect(projectGuidance(job({ compiledAt: '2026-01-01T00:00:00Z', state: { sources: [{}] } })).tab).toBe('compile');
  });
  it('keeps human review explicit after checks pass', () => {
    expect(projectGuidance(job({ compiledAt: '2026-01-01T00:00:00Z', compile: { verdict: 'compiled' }, state: { sources: [{}] } }))).toMatchObject({ tab: 'brief', action: 'View the brief', why: expect.stringContaining('human review') });
  });
});
