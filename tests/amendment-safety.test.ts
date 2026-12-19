import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import fixture from './bloom-salon.json';
import { JobDTO, PatchJob } from '../src/lib/contracts/schemas';
import { applyPatchCommand } from '../src/lib/backend/commands';
import { referenceCompiler } from '../src/lib/contracts/reference-compiler';
import { assertState } from '../src/lib/contracts/invariants';
import { isStale } from '../src/lib/backend/dto';
import { materialRequirementChanges } from '../src/lib/brief/amendments';

const actor = '00000000-0000-4000-8000-000000000099';
const job = () => structuredClone(JobDTO.parse(fixture.initial));
function amendment(j: ReturnType<typeof job>, overrides: Record<string, unknown> = {}) {
  const req = j.state.requirements[0];
  return { action: 'reviewRequirement', expectedScopeRevision: j.scopeRevision, requirementId: req.id,
    status: req.status, disposition: req.disposition, evidence: req.evidence, title: req.title, description: req.description,
    category: req.category, featureKey: req.featureKey, boundaryFlags: req.boundaryFlags, conflict: req.conflict,
    amendment: true, ...overrides } as const;
}

describe('reviewed requirement amendment safeguards', () => {
  it('accepts same-ID title, description and category amendments only with explicit authorization', () => {
    for (const change of [{ title: 'Online booking updated' }, { description: 'Updated booking description.' }, { category: 'deliverable' }]) {
      const j = job(), before = j.state.requirements[0], oldSources = structuredClone(j.state.sources);
      const out = applyPatchCommand(j, amendment(j, change), actor);
      const updated = out.state.requirements.find((r) => r.id === before.id)!;
      expect(updated.id).toBe(before.id);
      expect(updated).toMatchObject(change);
      expect(out.state.sources).toEqual(oldSources);
      expect(out.scopeChanged).toBe(true);
    }
  });

  it('rejects reviewed material edits without marker, while allowing disposition-only and initial review', () => {
    const j = job();
    const reviewed = amendment(j);
    const { category: _category, amendment: _marker, ...legacyShape } = reviewed;
    void _category; void _marker;
    expect(() => applyPatchCommand(j, { ...legacyShape, title: 'Changed' }, actor)).toThrow(/explicit amendment/);
    expect(() => applyPatchCommand(j, { ...legacyShape, disposition: 'excluded' }, actor)).not.toThrow();
    const pending = job(); pending.state.requirements[0].reviewed = false;
    const { category: _pendingCategory, amendment: _pendingMarker, ...pendingLegacy } = amendment(pending);
    void _pendingCategory; void _pendingMarker;
    expect(() => applyPatchCommand(pending, { ...pendingLegacy, title: 'Reviewed title' }, actor)).not.toThrow();
  });

  it('rejects malformed category, missing target, stale revision, unknown fields and identity replacement', () => {
    const j = job(), valid = amendment(j);
    expect(PatchJob.safeParse({ ...valid, category: 'invented' }).success).toBe(false);
    expect(PatchJob.safeParse({ ...valid, requirementId: '00000000-0000-4000-8000-000000000099' }).success).toBe(true);
    expect(PatchJob.safeParse({ ...valid, surprise: true }).success).toBe(false);
    expect(() => applyPatchCommand(j, { ...valid, expectedScopeRevision: j.scopeRevision + 1 }, actor)).toThrow(/revision conflict/i);
    expect(() => applyPatchCommand(j, { ...valid, requirementId: '00000000-0000-4000-8000-000000000099' }, actor)).toThrow(/Requirement not found/);
    expect(PatchJob.safeParse({ ...valid, id: '00000000-0000-4000-8000-000000000099' }).success).toBe(false);
  });

  it('validates exact evidence and requires reviewed client attribution to keep confirmation', () => {
    const j = job(), req = j.state.requirements[0];
    const bad = [{ sourceId: req.evidence[0].sourceId, quote: 'fabricated', start: 0, end: 10 }];
    expect(() => applyPatchCommand(j, amendment(j, { description: 'Changed', evidence: bad }), actor)).toThrow(/Evidence does not match/);
    const freelancerEvidence = j.state.sources.find((s) => s.speaker === 'freelancer');
    if (freelancerEvidence) {
      const start = 0, quote = freelancerEvidence.text.slice(0, 12);
      expect(() => applyPatchCommand(j, amendment(j, { description: 'Changed', evidence: [{ sourceId: freelancerEvidence.id, quote, start, end: start + quote.length }] }), actor)).toThrow(/reviewed client-attributed evidence/);
    }
    expect(() => applyPatchCommand(j, amendment(j, { status: 'confirmed', disposition: 'included', evidence: [] }), actor)).toThrow();
  });

  it('keeps unchanged trimmed material fields and distinguishes evidence-only changes', () => {
    const j = job(), req = j.state.requirements[0];
    const changes = materialRequirementChanges(req, { title: ` ${req.title} `, description: req.description, category: req.category, featureKey: req.featureKey, boundaryFlags: [...req.boundaryFlags].reverse(), conflict: req.conflict });
    expect(changes).toEqual([]);
    const text = 'The client confirms this requirement remains in scope.';
    const appended = applyPatchCommand(j, { action: 'appendClarification', expectedScopeRevision: j.scopeRevision, text, speaker: 'client', attest: true }, actor);
    j.state = appended.state;
    j.scopeRevision += 1; // persistence commits the append as a new scope revision
    const source = j.state.sources.at(-1)!;
    const changedEvidence = [{ sourceId: source.id, quote: text, start: 0, end: text.length }];
    const out = applyPatchCommand(j, amendment(j, { evidence: changedEvidence, amendment: undefined }), actor);
    expect(out.state.requirements.find((r) => r.id === req.id)?.id).toBe(req.id);
    expect(out.state.requirements.find((r) => r.id === req.id)?.evidence[0]?.sourceId).toBe(source.id);
  });

  it('supports the 20-percent to 50-percent commitment amendment without replacing its UUID', () => {
    const j = job();
    j.state.requirements[0].title = 'Booking deposit';
    j.state.requirements[0].description = 'Customers must pay a 20% deposit when booking.';
    j.state = referenceCompiler.deriveTests(j.id, j.state);
    assertState(j.id, j.state);
    const before = j.state.requirements[0];
    const sourceText = 'Customers now confirm a 50% deposit when booking.';
    const appended = applyPatchCommand(j, { action: 'appendClarification', expectedScopeRevision: j.scopeRevision, text: sourceText, speaker: 'client', attest: true }, actor);
    j.state = appended.state;
    j.scopeRevision += 1; // persistence commits the append as a new scope revision
    const source = j.state.sources.at(-1)!;
    const out = applyPatchCommand(j, amendment(j, { title: 'Booking deposit', description: 'Customers must pay a 50% deposit when booking.', evidence: [{ sourceId: source.id, quote: sourceText, start: 0, end: sourceText.length }] }), actor);
    expect(out.state.requirements.find((r) => r.id === before.id)?.description).toBe('Customers must pay a 50% deposit when booking.');
    expect(out.state.requirements.find((r) => r.id === before.id)?.evidence[0]?.sourceId).toBe(source.id);
    expect(out.state.requirements.filter((r) => r.id === before.id)).toHaveLength(1);
    expect(out.state.sources).toEqual(j.state.sources);
  });

  it('retains prior-revision questionnaire staleness after the scope amendment', () => {
    const response = { id: 'response', questionnaire_id: 'questionnaire', answers: [], application_results: [], review_state: 'submitted', reviewed_at: null, submitted_at: 'now' };
    const questionnaire = (scope_revision: number) => ({ id: 'q', job_id: 'j', created_at: 'now', questions: [], token_hash: 'hash', revoked_at: null, scope_revision });
    const jobRow = (scope_revision: number) => ({ id: 'j', owner_id: 'owner', title: 'job', state: {}, presentation: {}, scope_revision, doc_revision: 0, compiled_at: null, created_at: 'now', updated_at: 'now' }) as Parameters<typeof isStale>[2];
    expect(isStale(response, questionnaire(5), jobRow(6))).toBe(true);
    expect(isStale(response, questionnaire(6), jobRow(6))).toBe(false);
  });

  it('reopens dependent decisions but preserves unrelated resolved decisions canonically', () => {
    const j = job();
    const resolve = (key: string) => {
      const t = j.state.tests.find((x) => x.key === key)!;
      const source = j.state.sources.find((s) => s.speaker === 'client')!;
      const text = source.text.slice(0, 12);
      const out = applyPatchCommand(j, { action: 'resolveTest', expectedScopeRevision: j.scopeRevision, testId: t.id, sourceId: source.id, optionId: null, text }, actor);
      j.state = out.state;
    };
    resolve('generic.deliverables'); resolve('generic.budget');
    const req = j.state.requirements[0], beforeId = req.id;
    const out = applyPatchCommand(j, amendment(j, { description: `${req.description} (updated)` }), actor);
    expect(out.state.requirements.find((r) => r.id === beforeId)?.id).toBe(beforeId);
    const affected = out.state.tests.find((t) => t.key === 'generic.deliverables')!;
    const unaffected = out.state.tests.find((t) => t.key === 'generic.budget')!;
    expect(affected.id).toBe(j.state.tests.find((t) => t.key === 'generic.deliverables')!.id);
    expect(affected.state).toBe('unresolved');
    expect(unaffected.state).toBe('resolved');
    expect(unaffected.decision).toEqual(j.state.tests.find((t) => t.key === 'generic.budget')!.decision);
  });
});
