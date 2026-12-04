import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import type { ExportSettings, PptxMetadata, RenderedFrame, SlidesPerPage } from '../types';

const PAPER_SIZES_PT = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
} as const;

export interface EffectivePageSpec {
  pageWidth: number;
  pageHeight: number;
  margin: number;
  effectiveSlidesPerPage: SlidesPerPage;
  showNotes: boolean;
  isExactSlide: boolean;
  usePillFooter: boolean;
}

const CHAR_REPLACEMENTS: Record<string, string> = {
  '\u2014': '-', // em dash
  '\u2013': '-', // en dash
  '\u2012': '-',
  '\u2018': "'",
  '\u2019': "'",
  '\u201c': '"',
  '\u201d': '"',
  '\u2022': '*',
  '\u00b7': '*',
  '\u2026': '...',
  '\u2192': '->',
  '\u2190': '<-',
  '\u2194': '<->',
  '\u00d7': 'x',
  '\u00f7': '/',
  '\u2265': '>=',
  '\u2264': '<=',
  '\u2260': '!=',
  '\u00a0': ' ',
};

export function sanitizeWinAnsi(text: string): string {
  const normalized = text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, '  ');
  let out = '';
  for (const ch of normalized) {
    if (ch in CHAR_REPLACEMENTS) {
      out += CHAR_REPLACEMENTS[ch];
      continue;
    }
    const code = ch.charCodeAt(0);
    if (code === 10 || (code >= 32 && code <= 126) || (code >= 160 && code <= 255)) {
      out += ch;
    }
  }
  return out.replace(/[ ]{3,}/g, '  ').trim();
}

export function formatSpeakerNotesText(rawNote: string): { text: string; isPlaceholder: boolean } {
  if (!rawNote.trim()) {
    return { text: 'No speaker notes on this slide.', isPlaceholder: true };
  }
  const cleanNote = sanitizeWinAnsi(rawNote);
  if (!cleanNote) {
    return {
      text: '[Speaker notes contain characters unsupported by standard PDF fonts.]',
      isPlaceholder: true,
    };
  }
  return { text: cleanNote, isPlaceholder: false };
}

export function normalizePdfFilename(rawInput: string): string {
  const stem = rawInput.trim().replace(/(?:\.pdf)+$/i, '').trim();
  return stem ? `${stem}.pdf` : '';
}

export function resolveEffectivePageSpec(
  settings: ExportSettings,
  slideWidthPt: number,
  slideHeightPt: number,
): EffectivePageSpec {
  const safeSlideW = Number.isFinite(slideWidthPt) && slideWidthPt > 50 ? slideWidthPt : 720;
  const safeSlideH = Number.isFinite(slideHeightPt) && slideHeightPt > 50 ? slideHeightPt : 405;

  const showNotes = settings.includeSpeakerNotes && settings.slidesPerPage === 1;
  const effectiveSlidesPerPage: SlidesPerPage = showNotes ? 1 : settings.slidesPerPage;

  if (settings.pageSize === 'slide' && effectiveSlidesPerPage === 1 && !showNotes) {
    const margin = settings.includeMargins ? 24 : 0;
    return {
      pageWidth: safeSlideW,
      pageHeight: safeSlideH,
      margin,
      effectiveSlidesPerPage: 1,
      showNotes: false,
      isExactSlide: true,
      usePillFooter: margin === 0,
    };
  }

  const paper = settings.pageSize === 'letter' ? PAPER_SIZES_PT.letter : PAPER_SIZES_PT.a4;

  let landscape: boolean;
  if (settings.orientation === 'landscape') {
    landscape = true;
  } else if (settings.orientation === 'portrait') {
    landscape = false;
  } else {
    // Auto orientation: portrait for speaker notes or 2-up stacked handouts; match slide aspect otherwise
    if (showNotes || effectiveSlidesPerPage === 2) {
      landscape = false;
    } else {
      landscape = safeSlideW >= safeSlideH;
    }
  }

  const pageWidth = landscape ? paper.height : paper.width;
  const pageHeight = landscape ? paper.width : paper.height;
  const margin = settings.includeMargins || effectiveSlidesPerPage > 1 || showNotes ? 32 : 0;

  return {
    pageWidth,
    pageHeight,
    margin,
    effectiveSlidesPerPage,
    showNotes,
    isExactSlide: false,
    usePillFooter: margin === 0,
  };
}

function fitRectInBox(
  imgWidth: number,
  imgHeight: number,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
): { x: number; y: number; width: number; height: number } {
  const scale = Math.min(boxW / imgWidth, boxH / imgHeight);
  const width = imgWidth * scale;
  const height = imgHeight * scale;
  const x = boxX + (boxW - width) / 2;
  const y = boxY + (boxH - height) / 2;
  return { x, y, width, height };
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const lines: string[] = [];
  const paragraphs = text.split('\n');

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
        }
        // Handle single very long word gracefully
        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }

    if (current) {
      lines.push(current);
    }
  }

  return lines;
}

async function embedFrameImage(pdf: PDFDocument, frame: RenderedFrame): Promise<PDFImage> {
  if (frame.mime === 'image/png') {
    return pdf.embedPng(frame.bytes);
  }
  return pdf.embedJpg(frame.bytes);
}

function drawFooterNumber(
  page: PDFPage,
  text: string,
  font: PDFFont,
  pageWidth: number,
  margin: number,
  usePillFooter: boolean,
): void {
  const fontSize = 8.5;
  const textWidth = font.widthOfTextAtSize(text, fontSize);
  if (usePillFooter) {
    const padX = 7;
    const padY = 4;
    const boxW = textWidth + padX * 2;
    const boxH = fontSize + padY * 2;
    const bx = pageWidth - boxW - 12;
    const by = 10;
    page.drawRectangle({
      x: bx,
      y: by,
      width: boxW,
      height: boxH,
      color: rgb(0.09, 0.09, 0.1),
      opacity: 0.72,
    });
    page.drawText(text, {
      x: bx + padX,
      y: by + padY + 1,
      size: fontSize,
      font,
      color: rgb(0.97, 0.97, 0.96),
    });
    return;
  }

  page.drawText(text, {
    x: pageWidth - Math.max(margin, 20) - textWidth,
    y: 12,
    size: fontSize,
    font,
    color: rgb(0.45, 0.45, 0.48),
  });
}

async function appendDeckToPdf(
  pdf: PDFDocument,
  frames: RenderedFrame[],
  metadata: PptxMetadata,
  settings: ExportSettings,
  regularFont: PDFFont,
  boldFont: PDFFont,
): Promise<number> {
  if (frames.length === 0) {
    return 0;
  }

  const spec = resolveEffectivePageSpec(settings, metadata.widthPt, metadata.heightPt);
  const perPage = spec.effectiveSlidesPerPage;
  const totalDeckPages = Math.ceil(frames.length / perPage);
  const footerReserve = settings.includeSlideNumbers && spec.margin > 0 ? 18 : 0;
  const drawBorder = !spec.isExactSlide || spec.margin > 0;

  let addedPages = 0;

  for (let pageIdx = 0; pageIdx < totalDeckPages; pageIdx++) {
    const chunk = frames.slice(pageIdx * perPage, (pageIdx + 1) * perPage);
    const page = pdf.addPage([spec.pageWidth, spec.pageHeight]);
    addedPages += 1;

    // Paint clean white paper background
    page.drawRectangle({
      x: 0,
      y: 0,
      width: spec.pageWidth,
      height: spec.pageHeight,
      color: rgb(1, 1, 1),
    });

    const usableX = spec.margin;
    const usableY = spec.margin + footerReserve;
    const usableW = spec.pageWidth - spec.margin * 2;
    const usableH = spec.pageHeight - spec.margin * 2 - footerReserve;

    if (spec.showNotes && chunk[0]) {
      const frame = chunk[0];
      const img = await embedFrameImage(pdf, frame);
      const slideAreaH = usableH * 0.56;
      const slideAreaY = usableY + usableH - slideAreaH;
      const rect = fitRectInBox(img.width, img.height, usableX, slideAreaY, usableW, slideAreaH);

      page.drawImage(img, rect);
      page.drawRectangle({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        borderColor: rgb(0.84, 0.82, 0.78),
        borderWidth: 0.75,
      });

      const dividerY = slideAreaY - 14;
      page.drawLine({
        start: { x: usableX, y: dividerY },
        end: { x: usableX + usableW, y: dividerY },
        thickness: 0.75,
        color: rgb(0.85, 0.84, 0.81),
      });

      const heading = `SLIDE ${frame.slideIndex + 1} SPEAKER NOTES`;
      page.drawText(heading, {
        x: usableX,
        y: dividerY - 16,
        size: 8.5,
        font: boldFont,
        color: rgb(0.42, 0.42, 0.46),
      });

      const rawNote = frame.note ?? metadata.notes[frame.slideIndex] ?? '';
      const formattedNote = formatSpeakerNotesText(rawNote);
      const noteFontSize = 10;
      const lineHeight = 14.5;
      const wrapped = wrapText(formattedNote.text, regularFont, noteFontSize, usableW);

      let cursorY = dividerY - 34;
      const minY = usableY + 4;
      for (let li = 0; li < wrapped.length; li++) {
        if (cursorY < minY) {
          break;
        }
        const isLastFitting = cursorY - lineHeight < minY && li < wrapped.length - 1;
        const lineText = isLastFitting ? `${wrapped[li].slice(0, Math.max(0, wrapped[li].length - 3))}...` : wrapped[li];
        if (lineText) {
          page.drawText(lineText, {
            x: usableX,
            y: cursorY,
            size: noteFontSize,
            font: regularFont,
            color: formattedNote.isPlaceholder ? rgb(0.55, 0.55, 0.58) : rgb(0.14, 0.14, 0.16),
          });
        }
        cursorY -= lineHeight;
      }
    } else if (perPage === 1 && chunk[0]) {
      const img = await embedFrameImage(pdf, chunk[0]);
      const rect = fitRectInBox(img.width, img.height, usableX, usableY, usableW, usableH);
      page.drawImage(img, rect);
      if (drawBorder) {
        page.drawRectangle({
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          borderColor: rgb(0.84, 0.82, 0.78),
          borderWidth: 0.6,
        });
      }
    } else {
      const cols = perPage === 4 ? 2 : spec.pageWidth > spec.pageHeight ? 2 : 1;
      const rows = perPage === 4 ? 2 : spec.pageWidth > spec.pageHeight ? 1 : 2;
      const gap = 18;
      const cellW = (usableW - gap * (cols - 1)) / cols;
      const cellH = (usableH - gap * (rows - 1)) / rows;
      const labelSpace = 14;

      for (let slot = 0; slot < chunk.length; slot++) {
        const frame = chunk[slot];
        const img = await embedFrameImage(pdf, frame);
        const col = slot % cols;
        const row = Math.floor(slot / cols);
        const cellX = usableX + col * (cellW + gap);
        const cellTopY = usableY + usableH - row * (cellH + gap);
        const cellBottomY = cellTopY - cellH;

        const rect = fitRectInBox(
          img.width,
          img.height,
          cellX,
          cellBottomY + labelSpace,
          cellW,
          cellH - labelSpace,
        );
        page.drawImage(img, rect);
        page.drawRectangle({
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          borderColor: rgb(0.84, 0.82, 0.78),
          borderWidth: 0.6,
        });

        page.drawText(`Slide ${frame.slideIndex + 1}`, {
          x: rect.x,
          y: rect.y - 11,
          size: 8,
          font: regularFont,
          color: rgb(0.45, 0.45, 0.48),
        });
      }
    }

    if (settings.includeSlideNumbers) {
      const label =
        perPage === 1 && chunk[0]
          ? `Slide ${chunk[0].slideIndex + 1} / ${metadata.slideCount}`
          : `Page ${pageIdx + 1} / ${totalDeckPages}`;
      drawFooterNumber(page, label, regularFont, spec.pageWidth, spec.margin, spec.usePillFooter);
    }
  }

  return addedPages;
}

export async function buildPdfFromFrames(
  frames: RenderedFrame[],
  metadata: PptxMetadata,
  settings: ExportSettings,
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (frames.length === 0) {
    throw new Error('Select at least one slide before exporting to PDF.');
  }
  const pdf = await PDFDocument.create();
  pdf.setCreator('SlidePress PDF');
  pdf.setProducer('SlidePress PDF (Browser-Side Converter)');
  pdf.setTitle(sanitizeWinAnsi(settings.filename.replace(/\.pdf$/i, '') || metadata.fileName));

  const regularFont = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageCount = await appendDeckToPdf(pdf, frames, metadata, settings, regularFont, boldFont);
  const bytes = await pdf.save();
  return { bytes, pageCount };
}

export async function buildMergedPdf(
  decks: Array<{ frames: RenderedFrame[]; metadata: PptxMetadata }>,
  settings: ExportSettings,
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const nonEmpty = decks.filter((d) => d.frames.length > 0);
  if (nonEmpty.length === 0) {
    throw new Error('Select at least one slide before exporting to PDF.');
  }

  const pdf = await PDFDocument.create();
  pdf.setCreator('SlidePress PDF');
  pdf.setProducer('SlidePress PDF (Browser-Side Converter)');
  pdf.setTitle(sanitizeWinAnsi(settings.filename.replace(/\.pdf$/i, '') || 'Merged Presentations'));

  const regularFont = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);

  let pageCount = 0;
  for (const deck of nonEmpty) {
    pageCount += await appendDeckToPdf(
      pdf,
      deck.frames,
      deck.metadata,
      settings,
      regularFont,
      boldFont,
    );
  }

  const bytes = await pdf.save();
  return { bytes, pageCount };
}

export async function buildBatchZip(
  entries: Array<{ filename: string; bytes: Uint8Array }>,
): Promise<Uint8Array> {
  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const entry of entries) {
    const cleanBase = entry.filename.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'presentation.pdf';
    const ensuredPdf = cleanBase.toLowerCase().endsWith('.pdf') ? cleanBase : `${cleanBase}.pdf`;

    let finalName = ensuredPdf;
    if (usedNames.has(finalName.toLowerCase())) {
      const stem = ensuredPdf.slice(0, -4);
      let counter = 2;
      while (usedNames.has(`${stem}-${counter}.pdf`.toLowerCase())) {
        counter += 1;
      }
      finalName = `${stem}-${counter}.pdf`;
    }
    usedNames.add(finalName.toLowerCase());
    zip.file(finalName, entry.bytes);
  }

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}
