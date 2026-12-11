import { describe, expect, it } from 'vitest';
import type { Job } from '@/lib/contracts/schemas';
import { DASH, SECTION_KEYS, buildBriefText, downloadName, utcStamp } from '../src/components/projects/brief/BriefExport';

const none: unknown[] = [];
const brief = { overview: [{ id: 'e1', text: 'Caf\u00e9 \u201cbooking\u201d site', requirementId: null, testId: null }], confirmed: none, responsibilities: none, constraints: none, pending: none, exclusions: none, checklist: none, clientQuestions: none, safeReply: '' };
// Structural stand-in used only by these tests.
const job = (order: string[]) => ({
  title: 'Caf\u00e9 \u2014 Plan', docRevision: 2, scopeRevision: 3, compiledAt: '2026-01-02T03:04:05Z',
  presentation: { sectionOrder: order }, compile: { verdict: 'warning', blockers: [], warnings: [], brief },
}) as unknown as Job;

describe('brief export', () => {
  it('keeps Unicode intact and never produces mojibake', () => {
    const text = buildBriefText(job(SECTION_KEYS), 'markdown');
    expect(text).toContain('# Caf\u00e9 \u2014 Plan');
    expect(text).toContain('\u201cbooking\u201d');
    expect(text).toContain(' \u00b7 ');
    expect(text).not.toContain('\u00e2\u20ac');
    expect(text).not.toContain('\u00c2');
  });
  it('exports saved section order only', () => {
    const reversed = [...SECTION_KEYS].reverse();
    const text = buildBriefText(job(reversed), 'text');
    expect(text.indexOf('CLIENT CLARIFICATIONS')).toBeLessThan(text.indexOf('PROJECT OVERVIEW'));
  });
  it('uses em dashes for unknown timestamps and ASCII file names', () => {
    expect(utcStamp(null)).toBe(DASH);
    expect(utcStamp('not a date')).toBe(DASH);
    expect(downloadName(job(SECTION_KEYS), 'md')).toBe('cafe-plan-brief.md');
  });
});
