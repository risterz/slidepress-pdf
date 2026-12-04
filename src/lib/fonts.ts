export const METRIC_FONT_FAMILIES = ['Carlito', 'Caladea', 'Arimo', 'Tinos'] as const;

let loadPromise: Promise<void> | null = null;

export function resetFontLoadCacheForTests(): void {
  loadPromise = null;
}

export async function ensureSlideFontsLoaded(timeoutMs = 2500): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts || typeof document.fonts.load !== 'function') {
    return;
  }

  if (loadPromise) {
    return loadPromise;
  }

  const fontSpecs = METRIC_FONT_FAMILIES.flatMap((family) => [
    `400 16px "${family}"`,
    `700 16px "${family}"`,
  ]);

  const loadingAll = Promise.allSettled(
    fontSpecs.map((spec) => {
      try {
        return document.fonts.load(spec);
      } catch {
        return Promise.resolve([]);
      }
    }),
  ).then(() => undefined);

  const timeoutGuard = new Promise<void>((resolve) => {
    setTimeout(resolve, Math.max(0, timeoutMs));
  });

  loadPromise = Promise.race([loadingAll, timeoutGuard]);
  return loadPromise;
}
