import Chart from 'chart.js/auto';
import JSZip from 'jszip';
import { PPTXViewer } from 'pptxviewjs';
import type { PptxMetadata, QualityPreset, RenderedFrame } from '../types';
import { ensureSlideFontsLoaded } from './fonts';

export interface QualityPresetConfig {
  width: number;
  mime: 'image/jpeg' | 'image/png';
  jpegQuality: number;
  label: string;
  description: string;
}

export const QUALITY_CONFIG: Record<QualityPreset, QualityPresetConfig> = {
  compact: {
    width: 1280,
    mime: 'image/jpeg',
    jpegQuality: 0.8,
    label: 'Compact',
    description: '1280px JPEG · Best for email & chat',
  },
  balanced: {
    width: 1920,
    mime: 'image/jpeg',
    jpegQuality: 0.92,
    label: 'Balanced HD',
    description: '1920px JPEG · Crisp slides, compact size',
  },
  lossless: {
    width: 2560,
    mime: 'image/png',
    jpegQuality: 1,
    label: 'Print Lossless',
    description: '2560px PNG · Sharpest text & tables',
  },
};

export interface ViewerLike {
  processor?: {
    clearCaches?: () => void;
    zip?: unknown;
  } | null;
  renderSlide(
    slideIndex: number,
    canvas?: HTMLCanvasElement | null,
    options?: Record<string, unknown>,
  ): Promise<unknown>;
  destroy(): void;
  _exposeGlobalsForCharts?: () => void;
}

// Module-level mutex prevents concurrent multi-deck renders from colliding on
// pptxviewjs's global window.currentProcessor / window.currentZipData chart hooks.
let sharedRenderQueue: Promise<void> = Promise.resolve();

function runOnSharedQueue<T>(task: () => Promise<T>): Promise<T> {
  const next = sharedRenderQueue.then(task);
  sharedRenderQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

export function computeCanvasSize(
  aspectRatio: number,
  targetWidth: number,
): { width: number; height: number } {
  const safeRatio =
    Number.isFinite(aspectRatio) && aspectRatio > 0.1 && aspectRatio < 10
      ? aspectRatio
      : 16 / 9;
  const width = Math.max(64, Math.round(targetWidth));
  const height = Math.max(64, Math.round(width / safeRatio));
  return { width, height };
}

function createAbortError(): Error {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('Slide rendering was cancelled.', 'AbortError');
  }
  const err = new Error('Slide rendering was cancelled.');
  err.name = 'AbortError';
  return err;
}

function assertActive(disposed: boolean, signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw createAbortError();
  }
  if (disposed) {
    throw new Error('SlideRenderSession has been disposed.');
  }
}

async function blobToUint8Array(blob: Blob): Promise<Uint8Array | null> {
  if (typeof blob.arrayBuffer === 'function') {
    return new Uint8Array(await blob.arrayBuffer());
  }
  if (typeof Response !== 'undefined') {
    try {
      const ab = await new Response(blob).arrayBuffer();
      if (ab.byteLength > 0) {
        return new Uint8Array(ab);
      }
    } catch {
      // Fall through to FileReader / data URL fallback
    }
  }
  if (typeof FileReader !== 'undefined') {
    const reader = new FileReader();
    if (typeof reader.readAsArrayBuffer === 'function') {
      return new Promise<Uint8Array>((resolve, reject) => {
        reader.onload = () => {
          if (reader.result instanceof ArrayBuffer) {
            resolve(new Uint8Array(reader.result));
          } else {
            reject(new Error('Failed to decode canvas blob.'));
          }
        };
        reader.onerror = () => reject(reader.error ?? new Error('Failed to read canvas blob.'));
        reader.readAsArrayBuffer(blob);
      });
    }
  }
  return null;
}

async function canvasToBytes(
  canvas: HTMLCanvasElement,
  mime: 'image/jpeg' | 'image/png',
  quality: number,
): Promise<Uint8Array> {
  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), mime, mime === 'image/jpeg' ? quality : undefined);
    });
    if (blob) {
      const decoded = await blobToUint8Array(blob);
      if (decoded && decoded.byteLength > 0) {
        return decoded;
      }
    }
  }

  const dataUrl = canvas.toDataURL(mime, mime === 'image/jpeg' ? quality : undefined);
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function registerBrowserGlobals(): void {
  const g = globalThis as Record<string, unknown>;
  if (!g.Chart) {
    g.Chart = Chart;
  }
  if (!g.JSZip) {
    g.JSZip = JSZip;
  }
}

export class SlideRenderSession {
  private readonly viewer: ViewerLike;
  private readonly canvas: HTMLCanvasElement;
  private readonly metadata: PptxMetadata;
  private disposed = false;

  private constructor(
    viewer: ViewerLike,
    canvas: HTMLCanvasElement,
    metadata: PptxMetadata,
  ) {
    this.viewer = viewer;
    this.canvas = canvas;
    this.metadata = metadata;
  }

  static async create(buffer: ArrayBuffer, metadata: PptxMetadata): Promise<SlideRenderSession> {
    registerBrowserGlobals();
    await ensureSlideFontsLoaded();

    return runOnSharedQueue(async () => {
      const canvas = document.createElement('canvas');
      const initial = computeCanvasSize(metadata.aspectRatio, 960);
      canvas.width = initial.width;
      canvas.height = initial.height;

      const viewer = new PPTXViewer({
        canvas,
        backgroundColor: '#ffffff',
        slideSizeMode: 'fit',
        autoExposeGlobals: true,
        autoChartRerenderDelayMs: 0,
      });

      await viewer.loadFile(buffer);
      return new SlideRenderSession(viewer as unknown as ViewerLike, canvas, metadata);
    });
  }

  static fromDepsForTests(
    viewer: ViewerLike,
    canvas: HTMLCanvasElement,
    metadata: PptxMetadata,
  ): SlideRenderSession {
    return new SlideRenderSession(viewer, canvas, metadata);
  }

  private enqueue<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    if (signal?.aborted) {
      return Promise.reject(createAbortError());
    }
    if (this.disposed) {
      return Promise.reject(new Error('SlideRenderSession has been disposed.'));
    }
    return runOnSharedQueue(async () => {
      assertActive(this.disposed, signal);
      return task();
    });
  }

  private async paintSlide(
    slideIndex: number,
    targetWidth: number,
    compositeWhiteBackdrop: boolean,
    signal?: AbortSignal,
  ): Promise<{ width: number; height: number }> {
    assertActive(this.disposed, signal);
    const { width, height } = computeCanvasSize(this.metadata.aspectRatio, targetWidth);

    // Clear inline CSS size written by pptxviewjs DrawingDocument.init on earlier renders,
    // otherwise pptxviewjs clamps canvas.width back down to the previous logical size (e.g. 480px).
    if (this.canvas.style) {
      this.canvas.style.width = '';
      this.canvas.style.height = '';
    }
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    try {
      this.viewer._exposeGlobalsForCharts?.();
    } catch {
      // Ignore optional chart global hook failures
    }

    await this.viewer.renderSlide(slideIndex, this.canvas, { quality: 'high' });
    assertActive(this.disposed, signal);

    if (compositeWhiteBackdrop) {
      const ctx = this.canvas.getContext('2d');
      if (ctx) {
        if (typeof ctx.save === 'function') ctx.save();
        if (typeof ctx.setTransform === 'function') ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        if (typeof ctx.restore === 'function') ctx.restore();
      }
    }

    return { width: this.canvas.width, height: this.canvas.height };
  }

  renderThumbnail(slideIndex: number, width = 480, signal?: AbortSignal): Promise<string> {
    return this.enqueue(async () => {
      await this.paintSlide(slideIndex, width, true, signal);
      const dataUrl = this.canvas.toDataURL('image/jpeg', 0.86);
      await yieldToMainThread();
      assertActive(this.disposed, signal);
      return dataUrl;
    }, signal);
  }

  renderExportFrame(
    slideIndex: number,
    quality: QualityPreset,
    signal?: AbortSignal,
  ): Promise<RenderedFrame> {
    const preset = QUALITY_CONFIG[quality];
    return this.enqueue(async () => {
      const { width, height } = await this.paintSlide(
        slideIndex,
        preset.width,
        preset.mime === 'image/jpeg',
        signal,
      );
      const bytes = await canvasToBytes(this.canvas, preset.mime, preset.jpegQuality);
      await yieldToMainThread();
      assertActive(this.disposed, signal);
      return {
        slideIndex,
        bytes,
        mime: preset.mime,
        width,
        height,
        note: this.metadata.notes[slideIndex] || '',
      };
    }, signal);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const proc = this.viewer.processor;
    try {
      proc?.clearCaches?.();
    } catch {
      // Ignore optional cache cleanup failure
    }
    if (typeof window !== 'undefined' && proc) {
      const win = window as unknown as Record<string, unknown>;
      const current = win.currentProcessor as { processor?: unknown } | undefined;
      if (current && current.processor === proc) {
        delete win.currentProcessor;
        delete win.currentZipData;
      }
    }
    try {
      this.viewer.destroy();
    } catch {
      // Ignore cleanup errors on already-destroyed viewer
    }
    if (this.canvas.style) {
      this.canvas.style.width = '';
      this.canvas.style.height = '';
    }
    this.canvas.width = 0;
    this.canvas.height = 0;
  }
}
