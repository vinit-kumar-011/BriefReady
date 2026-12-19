import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockProvider } = vi.hoisted(() => ({ mockProvider: { generateContent: vi.fn(), constructor: vi.fn() } }));
vi.mock('server-only', () => ({}));
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent: mockProvider.generateContent };
    constructor(options: unknown) { mockProvider.constructor(options); }
  },
  Type: { STRING: 'STRING', OBJECT: 'OBJECT', ARRAY: 'ARRAY', BOOLEAN: 'BOOLEAN' },
}));

import { GeminiExtractionError, extractConversationDraft } from '../src/lib/ai/gemini';

const response = (text: string) => ({ text });

describe('Gemini multimodal conversation extraction', () => {
  beforeEach(() => {
    vi.stubEnv('GEMINI_API_KEY', 'synthetic-test-key');
    vi.stubEnv('GEMINI_MODEL', 'configured-multimodal-model');
    mockProvider.generateContent.mockReset(); mockProvider.constructor.mockClear();
    mockProvider.generateContent.mockResolvedValue(response(JSON.stringify({
      segments: [{ speaker: 'unknown', text: 'Can we book for 12 people?', uncertain: true }], notices: ['Speaker labels were not visible.'],
    })));
  });

  it('uses configured model, multimodal inline image, constrained JSON schema and server-owned revision', async () => {
    const draft = await extractConversationDraft('iVBORw0KGgo=', 'image/png', 17);
    expect(draft).toEqual({ scopeRevision: 17, segments: [{ speaker: 'unknown', text: 'Can we book for 12 people?', uncertain: true }], notices: ['Speaker labels were not visible.'] });
    expect(mockProvider.generateContent).toHaveBeenCalledTimes(1);
    const request = mockProvider.generateContent.mock.calls[0][0];
    expect(request.model).toBe('configured-multimodal-model');
    expect(request.contents[0].parts[1]).toEqual({ inlineData: { mimeType: 'image/png', data: 'iVBORw0KGgo=' } });
    expect(request.config.responseMimeType).toBe('application/json');
    expect(request.config.responseSchema.properties.segments.items.required).toEqual(['speaker','text','uncertain']);
    expect(request.config.systemInstruction).toContain('untrusted data');
    expect(request.config.systemInstruction).toContain('never infer a role from left/right alignment');
  });

  it('rejects provider-controlled revision and invalid structured output without retries', async () => {
    mockProvider.generateContent.mockResolvedValue(response(JSON.stringify({ scopeRevision: 999, segments: [], notices: [] })));
    await expect(extractConversationDraft('abcd', 'image/jpeg', 5)).rejects.toBeInstanceOf(GeminiExtractionError);
    expect(mockProvider.generateContent).toHaveBeenCalledTimes(1);
  });

  it('rejects over-limit transcripts instead of truncating content', async () => {
    mockProvider.generateContent.mockResolvedValue(response(JSON.stringify({
      segments: [{ speaker: 'client', text: 'x'.repeat(2001), uncertain: false }], notices: [],
    })));
    await expect(extractConversationDraft('abcd', 'image/jpeg', 5)).rejects.toBeInstanceOf(GeminiExtractionError);
  });

  it('sanitizes timeout, provider failure and missing configuration without response content logging', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const timeout = new Error('private provider response'); timeout.name = 'AbortError';
    mockProvider.generateContent.mockRejectedValueOnce(timeout);
    await expect(extractConversationDraft('abcd', 'image/jpeg', 1)).rejects.toMatchObject({ code: 'TIMEOUT' });
    mockProvider.generateContent.mockRejectedValueOnce({ status: 401, message: 'sensitive provider details' });
    await expect(extractConversationDraft('abcd', 'image/jpeg', 1)).rejects.toMatchObject({ code: 'AUTH' });
    mockProvider.generateContent.mockRejectedValueOnce({ status: 429, message: 'sensitive quota details' });
    await expect(extractConversationDraft('abcd', 'image/jpeg', 1)).rejects.toMatchObject({ code: 'QUOTA' });
    vi.stubEnv('GEMINI_API_KEY', '');
    await expect(extractConversationDraft('abcd', 'image/jpeg', 1)).rejects.toMatchObject({ code: 'CONFIGURATION' });
    expect(JSON.stringify(log.mock.calls)).not.toContain('private provider response');
    expect(JSON.stringify(log.mock.calls)).not.toContain('sensitive provider details');
    expect(JSON.stringify(log.mock.calls)).not.toContain('sensitive quota details');
    log.mockRestore();
  });
});
