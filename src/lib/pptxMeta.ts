import JSZip from 'jszip';
import type { PptxMetadata } from '../types';

export type PptxValidationCode =
  | 'LEGACY_PPT'
  | 'INVALID_ZIP'
  | 'MISSING_PRESENTATION'
  | 'NO_SLIDES';

export class PptxValidationError extends Error {
  readonly code: PptxValidationCode;

  constructor(code: PptxValidationCode, message: string) {
    super(message);
    this.name = 'PptxValidationError';
    this.code = code;
  }
}

export type SlideRangeResult =
  | { ok: true; indices: number[] }
  | { ok: false; error: string };

const DEFAULT_WIDTH_EMU = 9144000; // 10 inches (16:9 standard widescreen)
const DEFAULT_HEIGHT_EMU = 5143500; // 5.625 inches
const EMU_PER_POINT = 12700;
const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

function isLegacyOleFile(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < OLE_SIGNATURE.length) {
    return false;
  }
  const head = new Uint8Array(buffer, 0, OLE_SIGNATURE.length);
  return OLE_SIGNATURE.every((byte, idx) => head[idx] === byte);
}

function parseXml(xmlText: string): Document {
  const parser = new DOMParser();
  return parser.parseFromString(xmlText, 'application/xml');
}

function getElementsByLocalName(root: Document | Element, localName: string): Element[] {
  const all = root.getElementsByTagName('*');
  const matches: Element[] = [];
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    if (el.localName === localName) {
      matches.push(el);
    }
  }
  return matches;
}

function normalizeZipPath(baseDir: string, target: string): string {
  const cleanTarget = target.replace(/\\/g, '/');
  if (cleanTarget.startsWith('/')) {
    return cleanTarget.slice(1);
  }
  const parts = baseDir ? baseDir.split('/').filter(Boolean) : [];
  for (const segment of cleanTarget.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      parts.pop();
    } else {
      parts.push(segment);
    }
  }
  return parts.join('/');
}

function parseRelationships(relsXml: string): Array<{ id: string; type: string; target: string }> {
  const doc = parseXml(relsXml);
  return getElementsByLocalName(doc, 'Relationship').map((el) => ({
    id: el.getAttribute('Id') ?? '',
    type: el.getAttribute('Type') ?? '',
    target: el.getAttribute('Target') ?? '',
  }));
}

function getAttrByLocalName(el: Element, localName: string): string | null {
  for (let i = 0; i < el.attributes.length; i++) {
    const attr = el.attributes[i];
    if (attr.localName === localName) {
      return attr.value;
    }
  }
  return null;
}

function extractNotesText(notesXml: string): string {
  const doc = parseXml(notesXml);
  const shapes = getElementsByLocalName(doc, 'sp');
  const paragraphs: string[] = [];

  for (const sp of shapes) {
    const placeholders = getElementsByLocalName(sp, 'ph');
    const phType = placeholders[0]?.getAttribute('type') ?? '';
    if (phType === 'sldNum' || phType === 'sldImg' || phType === 'hdr' || phType === 'ftr') {
      continue;
    }

    const pNodes = getElementsByLocalName(sp, 'p');
    for (const p of pNodes) {
      const chunks: string[] = [];
      for (let i = 0; i < p.childNodes.length; i++) {
        const child = p.childNodes[i];
        if (child.nodeType !== 1) continue;
        const childEl = child as Element;
        if (childEl.localName === 'fld') {
          const fldType = childEl.getAttribute('type') ?? '';
          if (fldType === 'slidenum') continue;
        }
        if (childEl.localName === 'br') {
          chunks.push('\n');
          continue;
        }
        const tNodes = getElementsByLocalName(childEl, 't');
        for (const t of tNodes) {
          if (t.textContent) {
            chunks.push(t.textContent);
          }
        }
      }
      const line = chunks.join('').trim();
      if (line) {
        paragraphs.push(line);
      }
    }
  }

  return paragraphs.join('\n').trim();
}

export async function inspectPptx(buffer: ArrayBuffer, fileName: string): Promise<PptxMetadata> {
  if (isLegacyOleFile(buffer)) {
    throw new PptxValidationError(
      'LEGACY_PPT',
      'Legacy binary .ppt files (PowerPoint 97-2003) are not supported. Re-save the presentation as .pptx in PowerPoint, LibreOffice, or Google Slides first.',
    );
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new PptxValidationError(
      'INVALID_ZIP',
      `"${fileName}" is not a valid .pptx archive. Check that the file is not corrupted or password-protected.`,
    );
  }

  const presEntry = zip.file('ppt/presentation.xml');
  if (!presEntry) {
    throw new PptxValidationError(
      'MISSING_PRESENTATION',
      `"${fileName}" is missing ppt/presentation.xml and does not appear to be a PowerPoint .pptx file.`,
    );
  }

  const presXmlText = await presEntry.async('text');
  const presDoc = parseXml(presXmlText);

  // Resolve slide dimensions in EMUs
  const sldSz = getElementsByLocalName(presDoc, 'sldSz')[0];
  const parsedCx = sldSz ? Number.parseInt(sldSz.getAttribute('cx') ?? '', 10) : NaN;
  const parsedCy = sldSz ? Number.parseInt(sldSz.getAttribute('cy') ?? '', 10) : NaN;
  const widthEmu = Number.isFinite(parsedCx) && parsedCx > 0 ? parsedCx : DEFAULT_WIDTH_EMU;
  const heightEmu = Number.isFinite(parsedCy) && parsedCy > 0 ? parsedCy : DEFAULT_HEIGHT_EMU;

  // Resolve ordered slide XML paths via presentation.xml.rels
  const presRelsEntry = zip.file('ppt/_rels/presentation.xml.rels');
  const relMap = new Map<string, string>();
  if (presRelsEntry) {
    const rels = parseRelationships(await presRelsEntry.async('text'));
    for (const rel of rels) {
      relMap.set(rel.id, normalizeZipPath('ppt', rel.target));
    }
  }

  const slidePaths: string[] = [];
  const sldIds = getElementsByLocalName(presDoc, 'sldId');
  for (const sldId of sldIds) {
    // r:id attribute has localName 'id' in relationships namespace, distinct from numeric 'id'
    let rId: string | null = null;
    for (let i = 0; i < sldId.attributes.length; i++) {
      const attr = sldId.attributes[i];
      if (attr.name === 'r:id' || (attr.localName === 'id' && attr.prefix === 'r')) {
        rId = attr.value;
        break;
      }
    }
    if (!rId) {
      const fallback = getAttrByLocalName(sldId, 'id');
      if (fallback && relMap.has(fallback)) {
        rId = fallback;
      }
    }
    if (rId && relMap.has(rId)) {
      const targetPath = relMap.get(rId)!;
      if (zip.file(targetPath)) {
        slidePaths.push(targetPath);
      }
    }
  }

  // Fallback to numeric scan of ppt/slides/slideN.xml if sldIdLst resolution yielded none
  if (slidePaths.length === 0) {
    const discovered: Array<{ num: number; path: string }> = [];
    zip.forEach((relPath) => {
      const match = /^ppt\/slides\/slide(\d+)\.xml$/i.exec(relPath);
      if (match) {
        discovered.push({ num: Number.parseInt(match[1], 10), path: relPath });
      }
    });
    discovered.sort((a, b) => a.num - b.num);
    for (const item of discovered) {
      slidePaths.push(item.path);
    }
  }

  if (slidePaths.length === 0) {
    throw new PptxValidationError(
      'NO_SLIDES',
      `"${fileName}" does not contain any slides to convert.`,
    );
  }

  // Extract speaker notes strictly via each slide's .rels file
  const notes: string[] = [];
  for (const slidePath of slidePaths) {
    const lastSlash = slidePath.lastIndexOf('/');
    const slideDir = lastSlash >= 0 ? slidePath.slice(0, lastSlash) : '';
    const slideFile = lastSlash >= 0 ? slidePath.slice(lastSlash + 1) : slidePath;
    const relsPath = `${slideDir}/_rels/${slideFile}.rels`;
    const slideRelsEntry = zip.file(relsPath);

    let noteText = '';
    if (slideRelsEntry) {
      const rels = parseRelationships(await slideRelsEntry.async('text'));
      const notesRel = rels.find((rel) => rel.type.endsWith('/notesSlide'));
      if (notesRel?.target) {
        const notesPath = normalizeZipPath(slideDir, notesRel.target);
        const notesEntry = zip.file(notesPath);
        if (notesEntry) {
          noteText = extractNotesText(await notesEntry.async('text'));
        }
      }
    }
    notes.push(noteText);
  }

  const widthPt = widthEmu / EMU_PER_POINT;
  const heightPt = heightEmu / EMU_PER_POINT;

  return {
    fileName,
    fileSize: buffer.byteLength,
    slideCount: slidePaths.length,
    widthEmu,
    heightEmu,
    widthPt,
    heightPt,
    aspectRatio: widthEmu / heightEmu,
    notes,
  };
}

export function parseSlideRange(input: string, totalSlides: number): SlideRangeResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter slide numbers or ranges, e.g. 1-3, 5' };
  }
  if (totalSlides <= 0) {
    return { ok: false, error: 'Presentation has no slides.' };
  }

  const parts = trimmed.split(',').map((part) => part.trim());
  const seen = new Set<number>();
  const indices: number[] = [];

  for (const part of parts) {
    if (!part) {
      return { ok: false, error: 'Remove trailing or empty commas.' };
    }

    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    if (rangeMatch) {
      const start = Number.parseInt(rangeMatch[1], 10);
      const end = Number.parseInt(rangeMatch[2], 10);
      if (start < 1 || end > totalSlides) {
        return {
          ok: false,
          error: `Range "${part}" is outside slides 1-${totalSlides}.`,
        };
      }
      if (start > end) {
        return {
          ok: false,
          error: `Range "${part}" is reversed (start must be <= end).`,
        };
      }
      for (let n = start; n <= end; n++) {
        const idx = n - 1;
        if (!seen.has(idx)) {
          seen.add(idx);
          indices.push(idx);
        }
      }
      continue;
    }

    if (/^\d+$/.test(part)) {
      const num = Number.parseInt(part, 10);
      if (num < 1 || num > totalSlides) {
        return {
          ok: false,
          error: `Slide ${num} is out of range (1-${totalSlides}).`,
        };
      }
      const idx = num - 1;
      if (!seen.has(idx)) {
        seen.add(idx);
        indices.push(idx);
      }
      continue;
    }

    return {
      ok: false,
      error: `Invalid slide token "${part}". Use numbers and ranges like 1-3, 5.`,
    };
  }

  if (indices.length === 0) {
    return { ok: false, error: 'Select at least one slide.' };
  }

  return { ok: true, indices };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
