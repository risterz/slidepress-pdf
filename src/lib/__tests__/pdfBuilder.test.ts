import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  buildBatchZip,
  buildMergedPdf,
  buildPdfFromFrames,
  formatSpeakerNotesText,
  normalizePdfFilename,
  resolveEffectivePageSpec,
  sanitizeWinAnsi,
} from '../pdfBuilder';
import type { ExportSettings, PptxMetadata, RenderedFrame } from '../../types';

// Minimal valid 1x1 red PNG (68 bytes)
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function tinyPngBytes(): Uint8Array {
  const binary = atob(TINY_PNG_BASE64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

const sampleMeta: PptxMetadata = {
  fileName: 'deck.pptx',
  fileSize: 2048,
  slideCount: 5,
  widthEmu: 9144000,
  heightEmu: 5143500,
  widthPt: 720,
  heightPt: 405,
  aspectRatio: 16 / 9,
  notes: ['Note 1', 'Note 2', '', 'Note 4', 'Note 5'],
};

const baseSettings: ExportSettings = {
  filename: 'deck.pdf',
  pageSize: 'slide',
  orientation: 'auto',
  slidesPerPage: 1,
  quality: 'balanced',
  includeSlideNumbers: false,
  includeSpeakerNotes: false,
  includeMargins: false,
};

function makeFrames(count: number, notes?: string[]): RenderedFrame[] {
  const bytes = tinyPngBytes();
  return Array.from({ length: count }, (_, idx) => ({
    slideIndex: idx,
    bytes,
    mime: 'image/png' as const,
    width: 1920,
    height: 1080,
    note: notes ? notes[idx] ?? '' : '',
  }));
}

describe('sanitizeWinAnsi', () => {
  it('transliterates common typography and strips non-WinAnsi characters safely', () => {
    const cleaned = sanitizeWinAnsi('Q4 — Growth “20%” → 🚀 日本語 • ‘alpha’…');
    expect(cleaned).toContain('Q4 - Growth "20%" ->');
    expect(cleaned).toContain("* 'alpha'...");
    // Ensure every remaining character is within WinAnsi-safe ASCII/Latin-1 printable range
    for (const ch of cleaned) {
      const code = ch.charCodeAt(0);
      expect(code === 10 || (code >= 32 && code <= 255)).toBe(true);
    }
  });

  it('normalizes NFD accented Latin characters to NFC so they survive WinAnsi filtering', () => {
    const nfd = 'Cafe\u0301 re\u0301sume\u0301';
    expect(sanitizeWinAnsi(nfd)).toBe('Caf\u00e9 r\u00e9sum\u00e9');
  });

  it('distinguishes empty notes from non-WinAnsi-only notes instead of claiming no notes exist', () => {
    expect(formatSpeakerNotesText('')).toEqual({
      text: 'No speaker notes on this slide.',
      isPlaceholder: true,
    });
    expect(formatSpeakerNotesText('日本語メモ 🚀')).toEqual({
      text: '[Speaker notes contain characters unsupported by standard PDF fonts.]',
      isPlaceholder: true,
    });
    expect(formatSpeakerNotesText('Real note')).toEqual({
      text: 'Real note',
      isPlaceholder: false,
    });
  });
});

describe('normalizePdfFilename', () => {
  it('prevents double .pdf.pdf extensions when pasting filenames', () => {
    expect(normalizePdfFilename('deck.pdf')).toBe('deck.pdf');
    expect(normalizePdfFilename('deck.pdf.pdf')).toBe('deck.pdf');
    expect(normalizePdfFilename('My Deck')).toBe('My Deck.pdf');
    expect(normalizePdfFilename('   ')).toBe('');
  });
});

describe('resolveEffectivePageSpec', () => {
  it('keeps exact slide size when pageSize=slide and 1 slide per page without notes', () => {
    const spec = resolveEffectivePageSpec(baseSettings, 720, 405);
    expect(spec.pageWidth).toBeCloseTo(720, 1);
    expect(spec.pageHeight).toBeCloseTo(405, 1);
    expect(spec.effectiveSlidesPerPage).toBe(1);
    expect(spec.showNotes).toBe(false);
  });

  it('auto-upgrades pageSize=slide to A4 paper when handout grid (4-up) or speaker notes enabled', () => {
    const handoutSpec = resolveEffectivePageSpec({ ...baseSettings, slidesPerPage: 4 }, 720, 405);
    expect(handoutSpec.pageWidth).toBeCloseTo(841.89, 1);
    expect(handoutSpec.pageHeight).toBeCloseTo(595.28, 1);
    expect(handoutSpec.effectiveSlidesPerPage).toBe(4);

    const notesSpec = resolveEffectivePageSpec({ ...baseSettings, includeSpeakerNotes: true }, 720, 405);
    expect(notesSpec.pageWidth).toBeCloseTo(595.28, 1);
    expect(notesSpec.pageHeight).toBeCloseTo(841.89, 1);
    expect(notesSpec.showNotes).toBe(true);
  });

  it('reserves footer space or uses pill footer when margins are disabled on standard paper with slide numbers', () => {
    const spec = resolveEffectivePageSpec(
      { ...baseSettings, pageSize: 'a4', includeMargins: false, includeSlideNumbers: true },
      720,
      540,
    );
    expect(spec.usePillFooter).toBe(true);
  });
});

describe('buildPdfFromFrames', () => {
  it('creates a valid multi-page PDF matching exact slide dimensions in slide mode', async () => {
    const { bytes, pageCount } = await buildPdfFromFrames(makeFrames(3), sampleMeta, baseSettings);

    expect(pageCount).toBe(3);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(3);
    const first = pdf.getPage(0).getSize();
    expect(first.width).toBeCloseTo(720, 1);
    expect(first.height).toBeCloseTo(405, 1);
  });

  it('packs 5 slides into 2 A4 pages in 4-up handout mode', async () => {
    const settings: ExportSettings = {
      ...baseSettings,
      pageSize: 'a4',
      slidesPerPage: 4,
      includeSlideNumbers: true,
    };
    const { bytes, pageCount } = await buildPdfFromFrames(makeFrames(5), sampleMeta, settings);

    expect(pageCount).toBe(2);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(2);
    const size = pdf.getPage(0).getSize();
    expect(size.width).toBeCloseTo(841.89, 1);
    expect(size.height).toBeCloseTo(595.28, 1);
  });

  it('renders speaker notes containing non-WinAnsi Unicode without crashing', async () => {
    const frames = makeFrames(2, [
      'Q4 — “Launch” summary → 🚀 日本語\nSecond paragraph with bullets • item 1',
      '',
    ]);
    const settings: ExportSettings = {
      ...baseSettings,
      pageSize: 'letter',
      includeSpeakerNotes: true,
      includeSlideNumbers: true,
      includeMargins: true,
    };

    const { bytes, pageCount } = await buildPdfFromFrames(frames, sampleMeta, settings);
    expect(pageCount).toBe(2);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(2);
    const size = pdf.getPage(0).getSize();
    expect(size.width).toBeCloseTo(612, 1);
    expect(size.height).toBeCloseTo(792, 1);
  });
});

describe('buildMergedPdf and buildBatchZip', () => {
  it('merges frames from multiple decks into one PDF document', async () => {
    const { bytes, pageCount } = await buildMergedPdf(
      [
        { frames: makeFrames(2), metadata: sampleMeta },
        { frames: makeFrames(3), metadata: { ...sampleMeta, fileName: 'deck2.pptx' } },
      ],
      baseSettings,
    );

    expect(pageCount).toBe(5);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(5);
  });

  it('packages multiple generated PDFs into a valid ZIP archive with unique names', async () => {
    const pdf1 = await buildPdfFromFrames(makeFrames(1), sampleMeta, baseSettings);
    const pdf2 = await buildPdfFromFrames(makeFrames(1), sampleMeta, baseSettings);

    const zipBytes = await buildBatchZip([
      { filename: 'report.pdf', bytes: pdf1.bytes },
      { filename: 'report.pdf', bytes: pdf2.bytes },
    ]);

    const loaded = await JSZip.loadAsync(zipBytes);
    const names = Object.keys(loaded.files);
    expect(names).toHaveLength(2);
    expect(names).toContain('report.pdf');
    expect(names).toContain('report-2.pdf');
  });
});
