import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { AppError } from '../src/lib/backend/errors';
import { MAX_IMAGE_BYTES, validateConversationImage } from '../src/lib/ai/image-validation';
import { readBoundedJson } from '../src/lib/backend/http';

function png(width = 32, height = 24) {
  const bytes = Buffer.alloc(33);
  Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]).copy(bytes);
  bytes.writeUInt32BE(13, 8); bytes.write('IHDR', 12, 'ascii');
  bytes.writeUInt32BE(width, 16); bytes.writeUInt32BE(height, 20);
  bytes[24] = 8; bytes[25] = 6; bytes[26] = 0; bytes[27] = 0; bytes[28] = 0;
  return bytes;
}
function jpeg(width = 40, height = 30) {
  return Buffer.from([
    0xff,0xd8, 0xff,0xc0, 0x00,0x11, 0x08,
    (height >> 8) & 255,height & 255,(width >> 8) & 255,width & 255,3,
    1,0x11,0, 2,0x11,0, 3,0x11,0,
  ]);
}
const code = (error: unknown) => (error as AppError).code;

describe('bounded conversation image inspection', () => {
  it('accepts synthetic bounded PNG and JPEG headers and reports dimensions', () => {
    expect(validateConversationImage(png().toString('base64'), 'image/png')).toMatchObject({ width: 32, height: 24, byteLength: 33 });
    expect(validateConversationImage(jpeg().toString('base64'), 'image/jpeg')).toMatchObject({ width: 40, height: 30 });
  });
  it('rejects invalid alphabet, padding, noncanonical bits and data URLs', () => {
    for (const value of ['data:image/png;base64,AAAA','!!!!','AA=A','AB==','AAA']) {
      try { validateConversationImage(value, 'image/png'); throw new Error('expected invalid input'); } catch (error) { expect(code(error)).toBe('VALIDATION_ERROR'); }
    }
  });
  it('rejects MIME/signature mismatch and unsupported content', () => {
    expect(() => validateConversationImage(png().toString('base64'), 'image/jpeg')).toThrowError(AppError);
    expect(() => validateConversationImage(Buffer.from('GIF89a').toString('base64'), 'image/png')).toThrowError(AppError);
  });
  it('rejects truncated or malformed PNG header structures', () => {
    expect(() => validateConversationImage(Buffer.from([1,2,3]).toString('base64'), 'image/png')).toThrowError(AppError);
    const bad = png(); bad.writeUInt32BE(12, 8);
    expect(() => validateConversationImage(bad.toString('base64'), 'image/png')).toThrowError(AppError);
    const badType = png(); badType.write('JHDR', 12, 'ascii');
    expect(() => validateConversationImage(badType.toString('base64'), 'image/png')).toThrowError(AppError);
  });
  it('rejects malformed/truncated JPEG segments, missing SOF and zero dimensions', () => {
    expect(() => validateConversationImage(Buffer.from([0xff,0xd8,0xff,0xe0,0,1]).toString('base64'), 'image/jpeg')).toThrowError(AppError);
    expect(() => validateConversationImage(Buffer.from([0xff,0xd8,0xff,0xe0,0,4,1,2]).toString('base64'), 'image/jpeg')).toThrowError(AppError);
    expect(() => validateConversationImage(Buffer.from([0xff,0xd8,0xff,0xd9]).toString('base64'), 'image/jpeg')).toThrowError(AppError);
    expect(() => validateConversationImage(jpeg(0, 30).toString('base64'), 'image/jpeg')).toThrowError(AppError);
  });
  it('enforces side, total-pixel and decoded-byte bounds', () => {
    expect(() => validateConversationImage(png(4097, 1).toString('base64'), 'image/png')).toThrowError(AppError);
    expect(() => validateConversationImage(png(1, 4097).toString('base64'), 'image/png')).toThrowError(AppError);
    expect(() => validateConversationImage(png(4000, 4000).toString('base64'), 'image/png')).toThrowError(AppError);
    const tooBig = Buffer.alloc(MAX_IMAGE_BYTES + 1);
    expect(() => validateConversationImage(tooBig.toString('base64'), 'image/png')).toThrowError(AppError);
  });
  it('bounds actual streamed bytes when Content-Length is missing and rejects declared oversized requests early', async () => {
    const actualOversize = new Request('https://example.test', { method: 'POST', body: '12345' });
    await expect(readBoundedJson(actualOversize, 4)).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE' });
    const declared = new Request('https://example.test', { method: 'POST', headers: { 'Content-Length': '5' }, body: '{}' });
    await expect(readBoundedJson(declared, 4)).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE' });
    const misleading = new Request('https://example.test', { method: 'POST', headers: { 'Content-Length': '1' }, body: '12345' });
    await expect(readBoundedJson(misleading, 4)).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE' });
    const routeLimit = 2_900_000;
    const extractionBody = new Request('https://example.test', { method: 'POST', body: JSON.stringify({ imageBase64: 'x'.repeat(routeLimit) }) });
    await expect(readBoundedJson(extractionBody, routeLimit)).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE' });
  });
});
