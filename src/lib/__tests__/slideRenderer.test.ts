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
  const ctx = {
    fillStyle: '#000',
    fillRect,
    clearRect,
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ctx),
    toDataURL: vi.fn(() => 'data:image/jpeg;base64,ZmFrZQ=='),
    toBlob: vi.fn((cb: (blob: Blob | null) => void, mime?: string) => {
      const bytes = new Uint8Array([1, 2, 3, 4]);
      cb(new Blob([bytes], { type: mime ?? 'image/jpeg' }));
    }),
  } as unknown as HTMLCanvasElement;
  return { canvas, ctx, fillRect };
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
});
