import { describe, expect, it } from 'vitest';
import { canImportTranscriptDraft, validateConversationDimensions, validateConversationImage } from '../src/lib/conversation-image';

describe('conversation image browser validation', () => {
  it('allows attested revision-zero drafts only for the same project and current revision', () => {
    const valid = { draftJobId: 'project-a', activeJobId: 'project-a', draftRevision: 0, currentRevision: 0, attested: true };
    expect(canImportTranscriptDraft(valid)).toBe(true);
    expect(canImportTranscriptDraft({ ...valid, draftRevision: null })).toBe(false);
    expect(canImportTranscriptDraft({ ...valid, draftRevision: undefined })).toBe(false);
    expect(canImportTranscriptDraft({ ...valid, draftRevision: 2, currentRevision: 3 })).toBe(false);
    expect(canImportTranscriptDraft({ ...valid, draftJobId: 'project-a', activeJobId: 'project-b' })).toBe(false);
    expect(canImportTranscriptDraft({ ...valid, attested: false })).toBe(false);
  });
  it('accepts jpeg/png at the byte limit and rejects other formats and oversized files', () => {
    expect(validateConversationImage({ type: 'image/jpeg', size: 2 * 1024 * 1024 })).toBeNull();
    expect(validateConversationImage({ type: 'image/png', size: 1 })).toBeNull();
    expect(validateConversationImage({ type: 'image/webp', size: 10 })).toMatch(/JPEG or PNG/);
    expect(validateConversationImage({ type: 'image/png', size: 2 * 1024 * 1024 + 1 })).toMatch(/2 MiB/);
    expect(validateConversationImage({ type: 'image/png', size: 0 })).toMatch(/2 MiB/);
  });
  it('accepts exact dimension boundaries, rejects excess and unreadable dimensions', () => {
    expect(validateConversationDimensions(4096, 1)).toBeNull();
    expect(validateConversationDimensions(3000, 4000)).toBeNull();
    expect(validateConversationDimensions(4097, 1)).toMatch(/dimensions/);
    expect(validateConversationDimensions(4000, 4000)).toMatch(/dimensions/);
    expect(validateConversationDimensions(0, 100)).toMatch(/read/);
  });
});
