import { describe, expect, it, vi } from 'vitest';
import {
  QUALITY_CONFIG,
  SlideRenderSession,
  computeCanvasSize,
  type ViewerLike,
} from '../slideRenderer';
import type { PptxMetadata } from '../../types';

const mockMetadata: PptxMetadata = {
  fileName: 'deck.pptx',
  fileSize: 1024,
  slideCount: 3,
  widthEmu: 9144000,
  heightEmu: 5143500,
  widthPt: 720,
  heightPt: 405,
  aspectRatio: 16 / 9,
  notes: ['Note 1', '', 'Note 3'],
};

function createFakeCanvas() {
  const fillRect = vi.fn();
  const clearRect = vi.fn();
  const save = vi.fn();
  const restore = vi.fn();
  const operations: string[] = [];
  const ctx = {
    fillStyle: '#000',
    globalCompositeOperation: 'source-over',
    save,
    restore,
    fillRect: vi.fn((...args: unknown[]) => {
      operations.push(`fillRect:${ctx.globalCompositeOperation}:${ctx.fillStyle}`);
      fillRect(...args);
    }),
    clearRect,
  };
  const style = { width: '', height: '' };
  const canvas = {
    width: 0,
    height: 0,
    style,
    getContext: vi.fn(() => ctx),
    toDataURL: vi.fn(() => 'data:image/jpeg;base64,ZmFrZQ=='),
    toBlob: vi.fn((cb: (blob: Blob | null) => void, mime?: string) => {
      const bytes = new Uint8Array([1, 2, 3, 4]);
      cb(new Blob([bytes], { type: mime ?? 'image/jpeg' }));
    }),
  } as unknown as HTMLCanvasElement;
  return { canvas, ctx, fillRect, style, operations };
}

describe('computeCanvasSize', () => {
  it('computes exact proportional dimensions for 16:9 and 4:3 decks', () => {
    expect(computeCanvasSize(16 / 9, 1920)).toEqual({ width: 1920, height: 1080 });
    expect(computeCanvasSize(4 / 3, 1280)).toEqual({ width: 1280, height: 960 });
  });

  it('guards against invalid or non-positive aspect ratios by falling back to 16:9', () => {
    expect(computeCanvasSize(0, 1280)).toEqual({ width: 1280, height: 720 });
    expect(computeCanvasSize(Number.NaN, 1280)).toEqual({ width: 1280, height: 720 });
  });
});

describe('QUALITY_CONFIG', () => {
  it('maps compact, balanced, and lossless presets to exact resolutions and formats', () => {
    expect(QUALITY_CONFIG.compact).toMatchObject({ width: 1280, mime: 'image/jpeg', jpegQuality: 0.8 });
    expect(QUALITY_CONFIG.balanced).toMatchObject({ width: 1920, mime: 'image/jpeg', jpegQuality: 0.92 });
    expect(QUALITY_CONFIG.lossless).toMatchObject({ width: 2560, mime: 'image/png' });
  });
});

describe('SlideRenderSession cancellation and disposal', () => {
  it('aborts immediately when passed an already-aborted AbortSignal without invoking the viewer', async () => {
    const { canvas } = createFakeCanvas();
    const viewer: ViewerLike = {
      renderSlide: vi.fn(async () => {}),
      destroy: vi.fn(),
    };
    const session = SlideRenderSession.fromDepsForTests(viewer, canvas, mockMetadata);
    const controller = new AbortController();
    controller.abort();

    await expect(session.renderThumbnail(0, 480, controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
    await expect(session.renderExportFrame(0, 'balanced', controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(viewer.renderSlide).not.toHaveBeenCalled();
  });

  it('renders export frame bytes with attached speaker note and releases canvas on dispose', async () => {
    const { canvas, fillRect } = createFakeCanvas();
    const viewer: ViewerLike = {
      renderSlide: vi.fn(async () => {}),
      destroy: vi.fn(),
    };
    const session = SlideRenderSession.fromDepsForTests(viewer, canvas, mockMetadata);

    const frame = await session.renderExportFrame(0, 'balanced');
    expect(frame.slideIndex).toBe(0);
    expect(frame.width).toBe(1920);
    expect(frame.height).toBe(1080);
    expect(frame.mime).toBe('image/jpeg');
    expect(frame.bytes).toBeInstanceOf(Uint8Array);
    expect(frame.bytes.byteLength).toBeGreaterThan(0);
    expect(frame.note).toBe('Note 1');
    expect(fillRect).toHaveBeenCalled();

    session.dispose();
    expect(viewer.destroy).toHaveBeenCalledTimes(1);
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);

    await expect(session.renderThumbnail(0)).rejects.toThrow(/disposed/i);
  });

  it('resets canvas.style dimensions so pptxviewjs does not clamp exports to 480px and composites white backdrop after renderSlide', async () => {
    const { canvas, style, operations } = createFakeCanvas();
    const viewer: ViewerLike = {
      renderSlide: vi.fn(async (_idx, target) => {
        const c = target as HTMLCanvasElement;
        // Simulate pptxviewjs DrawingDocument.init clamping canvas.width when style.width is already set
        if (c.style.width) {
          c.width = Number.parseInt(c.style.width, 10);
          c.height = Number.parseInt(c.style.height, 10);
        } else {
          c.style.width = `${c.width}px`;
          c.style.height = `${c.height}px`;
        }
        operations.push('renderSlide');
      }),
      destroy: vi.fn(),
    };
    const session = SlideRenderSession.fromDepsForTests(viewer, canvas, mockMetadata);

    await session.renderThumbnail(0, 480);
    expect(style.width).toBe('480px');

    const frame = await session.renderExportFrame(0, 'lossless');
    expect(frame.width).toBe(2560);
    expect(frame.height).toBe(1440);
    expect(canvas.width).toBe(2560);
    expect(canvas.height).toBe(1440);

    // JPEG export should composite white behind slide AFTER renderSlide via destination-over
    operations.length = 0;
    await session.renderExportFrame(0, 'balanced');
    const renderIdx = operations.indexOf('renderSlide');
    const compositeIdx = operations.findIndex((op) => op.startsWith('fillRect:destination-over'));
    expect(renderIdx).toBeGreaterThanOrEqual(0);
    expect(compositeIdx).toBeGreaterThan(renderIdx);
  });

  it('serializes renders across distinct sessions and clears processor caches and matching globals on dispose', async () => {
    const { canvas: c1 } = createFakeCanvas();
    const { canvas: c2 } = createFakeCanvas();
    let inFlight = 0;
    let maxConcurrent = 0;
    const clearCaches = vi.fn();
    const fakeProcessor = { clearCaches };

    const makeViewer = (): ViewerLike => ({
      processor: fakeProcessor,
      renderSlide: vi.fn(async () => {
        inFlight += 1;
        maxConcurrent = Math.max(maxConcurrent, inFlight);
        await new Promise((r) => setTimeout(r, 20));
        inFlight -= 1;
      }),
      destroy: vi.fn(),
    });

    const s1 = SlideRenderSession.fromDepsForTests(makeViewer(), c1, mockMetadata);
    const s2 = SlideRenderSession.fromDepsForTests(makeViewer(), c2, mockMetadata);

    (window as unknown as Record<string, unknown>).currentProcessor = { processor: fakeProcessor };
    await Promise.all([s1.renderThumbnail(0, 480), s2.renderThumbnail(0, 480)]);
    expect(maxConcurrent).toBe(1);

    s1.dispose();
    expect(clearCaches).toHaveBeenCalledTimes(1);
    expect((window as unknown as Record<string, unknown>).currentProcessor).toBeUndefined();
    s2.dispose();
  });
});
