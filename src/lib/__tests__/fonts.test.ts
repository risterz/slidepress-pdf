import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  METRIC_FONT_FAMILIES,
  ensureSlideFontsLoaded,
  resetFontLoadCacheForTests,
} from '../fonts';

describe('ensureSlideFontsLoaded', () => {
  afterEach(() => {
    resetFontLoadCacheForTests();
    vi.restoreAllMocks();
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: undefined,
    });
  });

  it('resolves safely when document.fonts is unavailable', async () => {
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: undefined,
    });

    await expect(ensureSlideFontsLoaded(100)).resolves.toBeUndefined();
  });

  it('requests loading all four metric-compatible font families', async () => {
    const requested: string[] = [];
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        load: vi.fn((fontSpec: string) => {
          requested.push(fontSpec);
          return Promise.resolve([]);
        }),
      },
    });

    await ensureSlideFontsLoaded(500);

    for (const family of METRIC_FONT_FAMILIES) {
      expect(requested.some((spec) => spec.includes(family))).toBe(true);
    }
    expect(METRIC_FONT_FAMILIES).toEqual(['Carlito', 'Caladea', 'Arimo', 'Tinos']);
  });

  it('does not hang past timeoutMs when document.fonts.load stalls', async () => {
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        load: vi.fn(() => new Promise(() => {})),
      },
    });

    const start = Date.now();
    await ensureSlideFontsLoaded(50);
    const elapsed = Date.now() - start;

    expect(elapsed).toBeLessThan(400);
  });
});
