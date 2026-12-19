import { describe, expect, it } from 'vitest';
import { VERDICT_META } from '@/lib/dashboard/verdict';
import { draftNotice, verdictLabel } from '@/components/projects/brief/BriefExport';

describe('verdict presentation', () => {
  it('uses plain-language labels while preserving canonical verdict keys', () => {
    expect(Object.keys(VERDICT_META)).toEqual(['failed', 'warning', 'compiled']);
    expect(VERDICT_META.failed.label).toBe('Scope needs attention');
    expect(VERDICT_META.failed.description).toContain('blocking issues');
    expect(VERDICT_META.warning.label).toBe('Review recommended');
    expect(VERDICT_META.warning.description).toContain('non-blocking');
    expect(VERDICT_META.compiled.label).toBe('Scope checks passed');
    expect(VERDICT_META.compiled.description).toContain('Human review remains important');
    expect(verdictLabel('failed')).toBe('Scope needs attention');
    expect(draftNotice('warning')).toContain('non-blocking uncertainty');
    expect(draftNotice('compiled')).toContain('Configured scope checks have passed');
  });
});
