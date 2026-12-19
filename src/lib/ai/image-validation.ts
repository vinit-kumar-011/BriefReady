import 'server-only';
import { AppError } from '@/lib/backend/errors';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_BASE64_CHARS = 2_796_204;
export const MAX_IMAGE_DIMENSION = 4096;
export const MAX_IMAGE_PIXELS = 12_000_000;
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export type SupportedImageMime = 'image/jpeg' | 'image/png';
export type ValidatedImage = { mimeType: SupportedImageMime; byteLength: number; width: number; height: number };

function decodedLength(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return base64.length / 4 * 3 - padding;
}

function validateBase64(base64: string): number {
  if (base64.length > MAX_BASE64_CHARS) throw new AppError('PAYLOAD_TOO_LARGE');
  if (base64.length === 0 || base64.length % 4 !== 0 || !BASE64.test(base64)) throw new AppError('VALIDATION_ERROR');
  if (base64.endsWith('==') && (B64.indexOf(base64[base64.length - 3]) & 15) !== 0) throw new AppError('VALIDATION_ERROR');
  if (base64.endsWith('=') && !base64.endsWith('==') && (B64.indexOf(base64[base64.length - 2]) & 3) !== 0) throw new AppError('VALIDATION_ERROR');
  const size = decodedLength(base64);
  if (size <= 0) throw new AppError('VALIDATION_ERROR');
  if (size > MAX_IMAGE_BYTES) throw new AppError('PAYLOAD_TOO_LARGE');
  return size;
}

function pngDimensions(bytes: Buffer): { width: number; height: number } {
  if (bytes.length < 33 || !PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) throw new AppError('VALIDATION_ERROR');
  if (bytes.readUInt32BE(8) !== 13 || bytes.toString('ascii', 12, 16) !== 'IHDR') throw new AppError('VALIDATION_ERROR');
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  const bitDepth = bytes[24];
  const colorType = bytes[25];
  const validDepths: Record<number, readonly number[]> = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
  if (!validDepths[colorType]?.includes(bitDepth) || bytes[26] !== 0 || bytes[27] !== 0 || (bytes[28] !== 0 && bytes[28] !== 1)) {
    throw new AppError('VALIDATION_ERROR');
  }
  return { width, height };
}

const JPEG_SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
function jpegDimensions(bytes: Buffer): { width: number; height: number } {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new AppError('VALIDATION_ERROR');
  let offset = 2;
  let markers = 0;
  while (offset < bytes.length && markers < 256) {
    if (bytes[offset] !== 0xff) throw new AppError('VALIDATION_ERROR');
    while (offset < bytes.length && bytes[offset] === 0xff) offset++;
    if (offset >= bytes.length) throw new AppError('VALIDATION_ERROR');
    const marker = bytes[offset++];
    markers++;
    if (marker === 0x00 || marker === 0xd8 || marker === 0xd9 || marker === 0xda) throw new AppError('VALIDATION_ERROR');
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) throw new AppError('VALIDATION_ERROR');
    const segmentLength = bytes.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > bytes.length) throw new AppError('VALIDATION_ERROR');
    if (JPEG_SOF.has(marker)) {
      if (segmentLength < 8) throw new AppError('VALIDATION_ERROR');
      const height = bytes.readUInt16BE(offset + 3);
      const width = bytes.readUInt16BE(offset + 5);
      const components = bytes[offset + 7];
      if (components < 1 || segmentLength < 8 + components * 3) throw new AppError('VALIDATION_ERROR');
      return { width, height };
    }
    offset += segmentLength;
  }
  throw new AppError('VALIDATION_ERROR');
}

function assertDimensions(width: number, height: number) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 || width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION || width * height > MAX_IMAGE_PIXELS) {
    throw new AppError('VALIDATION_ERROR');
  }
}

/** Bounded header inspection only; it does not fully decode pixels or verify image checksums. */
export function validateConversationImage(base64: string, mimeType: SupportedImageMime): ValidatedImage {
  const expectedLength = validateBase64(base64);
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.byteLength !== expectedLength) throw new AppError('VALIDATION_ERROR');
  const isPng = PNG_SIGNATURE.every((byte, index) => bytes[index] === byte);
  if ((mimeType === 'image/png') !== isPng) throw new AppError('VALIDATION_ERROR');
  const dimensions = mimeType === 'image/png' ? pngDimensions(bytes) : jpegDimensions(bytes);
  assertDimensions(dimensions.width, dimensions.height);
  return { mimeType, byteLength: bytes.byteLength, ...dimensions };
}
