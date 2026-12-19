import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../src/lib/api-client';
import { presentBaselineCreateError, presentBaselineReadError, reconcileBaselineHistory } from '../src/lib/dashboard/baseline-errors';
import { BaselineSummary } from '../src/lib/contracts/schemas';

const css = readFileSync(new URL('../src/styles/theme.css', import.meta.url), 'utf8');
const lightBlock = css.match(/:root\s*\{([^}]+)\}/)?.[1] ?? '';
const darkBlock = css.match(/:root\[data-theme="dark"\]\s*\{([^}]+)\}/)?.[1] ?? '';
function cssValue(block: string, name: string): string {
  const value = block.match(new RegExp(`${name}\\s*:\\s*(#[0-9a-fA-F]{6})`))?.[1];
  if (!value) throw new Error(`Missing ${name} in theme CSS`);
  return value;
}
function luminance(color: string): number {
  const channels = [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16) / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}
function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

describe('semantic status theme tokens', () => {
  it('keeps status text at normal-text contrast in the authored light and dark palettes', () => {
    const roles = ['success', 'warning', 'error', 'info'];
    const darkSurface = cssValue(darkBlock, '--color-surface');
    for (const role of roles) {
      expect(contrast(cssValue(lightBlock, `--br-status-${role}-fg`), cssValue(lightBlock, `--br-status-${role}-bg`)), `${role} light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(cssValue(darkBlock, `--br-status-${role}-fg`), cssValue(darkBlock, `--br-status-${role}-bg`)), `${role} dark`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(cssValue(lightBlock, '--br-focus-ring'), '#ffffff')).toBeGreaterThanOrEqual(3);
    expect(contrast(cssValue(darkBlock, '--br-focus-ring'), darkSurface)).toBeGreaterThanOrEqual(3);
    expect(contrast(cssValue(lightBlock, '--br-interactive-border'), '#ffffff')).toBeGreaterThanOrEqual(3);
    expect(contrast(cssValue(darkBlock, '--br-interactive-border'), darkSurface)).toBeGreaterThanOrEqual(3);
  });
});

const baseline = BaselineSummary.parse({
  id: '00000000-0000-4000-8000-000000000091', version: 1, label: 'Working scope',
  scopeRevision: 4, docRevision: 2, createdAt: '2026-01-01T00:00:00.000Z', verdict: 'compiled',
  includedCount: 1, blockersCount: 0, warningsCount: 0,
});

describe('baseline operation-specific frontend error presentation', () => {
  it('uses safe list and comparison copy for generic and server failures', () => {
    const unsafe = new ApiError('INTERNAL', 'SQLSTATE secret stack trace', 500);
    expect(presentBaselineReadError('list', unsafe)).toMatchObject({ message: 'Unable to load baseline history. Please try again.', recovery: 'retry' });
    expect(presentBaselineReadError('compare', unsafe)).toMatchObject({ message: 'Unable to load this comparison. Try again to view the changes.', recovery: 'retry' });
    expect(presentBaselineReadError('list', new ApiError('ROUTE_UNAVAILABLE', 'database host internal.example', 500)).message).not.toContain('internal.example');
  });

  it('preserves authentication, unavailable-resource and revision-conflict recovery', () => {
    expect(presentBaselineReadError('list', new ApiError('UNAUTHORIZED', 'raw', 401))).toMatchObject({ recovery: 'sign-in', message: expect.stringContaining('Sign in') });
    expect(presentBaselineReadError('compare', new ApiError('NOT_FOUND', 'raw', 404))).toMatchObject({ recovery: 'refresh-history', message: expect.stringContaining('baseline is no longer available') });
    expect(presentBaselineReadError('compare', new ApiError('REVISION_CONFLICT', 'raw', 409))).toMatchObject({ recovery: 'refresh-project', message: expect.stringContaining('project has changed') });
  });

  it('only includes a retry duration when the backend supplied one', () => {
    expect(presentBaselineReadError('list', new ApiError('RATE_LIMITED', 'raw', 429))).not.toHaveProperty('retryAfterSeconds');
    expect(presentBaselineReadError('compare', new ApiError('RATE_LIMITED', 'raw', 429, { retryAfterSeconds: 7.2 }))).toMatchObject({ retryAfterSeconds: 8 });
  });

  it('keeps unknown create outcomes ambiguous and maps known conflicts without raw messages', () => {
    expect(presentBaselineCreateError('INTERNAL')).toMatchObject({ ambiguous: true, message: expect.stringContaining("couldn't confirm whether the baseline was saved") });
    expect(presentBaselineCreateError('REVISION_CONFLICT')).toMatchObject({ ambiguous: false, message: expect.stringContaining('project or baseline state changed') });
    expect(presentBaselineCreateError('VALIDATION_ERROR').message).not.toContain('database');
  });

  it('does not authorize explicit retry unless a successful history read confirms absence', () => {
    expect(reconcileBaselineHistory(null, 4, 2)).toEqual({ kind: 'unavailable' });
    expect(reconcileBaselineHistory([baseline], 4, 2)).toEqual({ kind: 'found', baseline });
    expect(reconcileBaselineHistory([], 4, 2)).toEqual({ kind: 'confirmed-absent' });
  });
});
