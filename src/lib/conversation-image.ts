export const CONVERSATION_IMAGE_LIMITS = { bytes: 2 * 1024 * 1024, edge: 4096, pixels: 12_000_000 } as const;

/** True only while a transcript draft belongs to this project/revision and has explicit review attestation. */
export function canImportTranscriptDraft(input: {
  draftJobId: string | null; activeJobId: string | null;
  draftRevision: number | null | undefined; currentRevision: number | null; attested: boolean;
}): boolean {
  const revision = input.draftRevision;
  return !!input.attested && !!input.draftJobId && input.draftJobId === input.activeJobId
    && typeof revision === 'number' && Number.isSafeInteger(revision) && revision >= 0
    && revision === input.currentRevision;
}
export type ImageFileMetadata = { type: string; size: number; width: number; height: number };
export function validateConversationImage(file: Pick<ImageFileMetadata, 'type' | 'size'>): string | null {
  if (file.type !== 'image/jpeg' && file.type !== 'image/png') return 'Choose a JPEG or PNG image.';
  if (file.size < 1 || file.size > CONVERSATION_IMAGE_LIMITS.bytes) return 'Image must be no larger than 2 MiB.';
  return null;
}
export function validateConversationDimensions(width: number, height: number): string | null {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) return 'This image could not be read.';
  if (width > CONVERSATION_IMAGE_LIMITS.edge || height > CONVERSATION_IMAGE_LIMITS.edge || width * height > CONVERSATION_IMAGE_LIMITS.pixels) return 'Image dimensions must be at most 4096 per side and 12 million pixels total.';
  return null;
}
