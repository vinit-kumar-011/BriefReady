import { describe, expect, it } from 'vitest';
import { projectGuidance } from '@/lib/dashboard/project-guidance';
type GuidanceInput = NonNullable<Parameters<typeof projectGuidance>[0]>;
const diagnostic = { id: 'd', code: 'UNRESOLVED_TEST' as const, message: 'Review this decision.', requirementId: null, testId: null };
function job(overrides: Partial<GuidanceInput> = {}): GuidanceInput {
  return { scopeRevision: 1, compiledAt: null, compile: { verdict: 'failed', blockers: [], warnings: [] }, state: { sources: [], tests: [], requirements: [], unsupported: [] }, responses: [], questionnaires: [], effectiveTestStates: {}, ...overrides };
}
const compiled = (overrides: Partial<GuidanceInput> = {}) => job({ compiledAt: '2026-01-01T00:00:00Z', state: { sources: [{ speaker: 'client' }], tests: [], requirements: [], unsupported: [] }, compile: { verdict: 'compiled', blockers: [], warnings: [] }, ...overrides });

describe('projectGuidance', () => {
  it('does not classify unavailable project data as empty', () => {
    expect(projectGuidance(null).state).toBe('unavailable');
    expect(projectGuidance(job(), { unavailable: true }).tab).toBeNull();
  });
  it('prioritizes an already submitted response', () => {
    expect(projectGuidance(job({ responses: [{ reviewState: 'submitted' }], state: { sources: [{ speaker: 'client' }], tests: [], requirements: [], unsupported: [] } })).state).toBe('response');
  });
  it('separates missing sources from saved but uncompiled source material', () => {
    expect(projectGuidance(job()).state).toBe('sources');
    expect(projectGuidance(job({ state: { sources: [{ speaker: 'client' }], tests: [], requirements: [], unsupported: [] } })).state).toBe('uncompiled');
  });
  it('does not analyze sources lacking client attribution', () => {
    expect(projectGuidance(job({ state: { sources: [{ speaker: 'unknown' }], tests: [], requirements: [], unsupported: [] } })).state).toBe('sources-unattributed');
  });
  it('differentiates blocking issues, warnings and clean compiled scope', () => {
    expect(projectGuidance(compiled({ compile: { verdict: 'failed', blockers: [diagnostic], warnings: [] } })).state).toBe('blocking');
    expect(projectGuidance(compiled({ compile: { verdict: 'warning', blockers: [], warnings: [diagnostic] } })).state).toBe('warning');
    expect(projectGuidance(compiled()).state).toBe('ready');
  });
  it('routes unresolved active blockers and active questionnaire without republishing', () => {
    const blocked = { sources: [{ speaker: 'client' as const }], tests: [{ id: 't', active: true, blocking: true, state: 'unresolved' as const }], requirements: [], unsupported: [] };
    expect(projectGuidance(compiled({ state: blocked })).state).toBe('blocking');
    expect(projectGuidance(compiled({ questionnaires: [{ status: 'active', scopeRevision: 1 }] })).why).toContain('does not need to be republished');
    expect(projectGuidance(compiled({ questionnaires: [{ status: 'active', scopeRevision: 0 }] })).state).toBe('questionnaire-stale');
  });
  it('prioritizes a submitted response over blockers and questionnaire state', () => {
    const response = { reviewState: 'submitted' as const };
    expect(projectGuidance(compiled({ responses: [response], compile: { verdict: 'failed', blockers: [{ ...diagnostic, code: 'CONFLICT' }], warnings: [] }, questionnaires: [{ status: 'active', scopeRevision: 0 }] })).state).toBe('response');
  });
  it('routes conflicting scope to recovery before ordinary blockers', () => {
    expect(projectGuidance(compiled({ compile: { verdict: 'failed', blockers: [{ ...diagnostic, code: 'CONFLICT' }], warnings: [] } })).state).toBe('conflict');
  });
  it('routes unreviewed requirements and assumptions to human review', () => {
    expect(projectGuidance(compiled({ state: { sources: [{ speaker: 'client' }], tests: [], requirements: [{ reviewed: false, conflict: false }], unsupported: [] } })).state).toBe('human-review');
  });
  it('prefers busy and stale recovery over otherwise actionable work', () => {
    expect(projectGuidance(compiled(), { busy: true }).state).toBe('busy');
    expect(projectGuidance(compiled(), { stale: true }).state).toBe('stale');
    expect(projectGuidance(compiled(), { stale: true }).action).toBeNull();
  });
});
