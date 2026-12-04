import { readFileSync } from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import {
  PptxValidationError,
  formatBytes,
  inspectPptx,
  parseSlideRange,
} from '../pptxMeta';

const SAMPLE_PPTX_PATH = path.resolve(__dirname, '../../../public/sample-deck.pptx');

async function buildSyntheticPptx(opts: {
  includeSldSz?: boolean;
  mismatchNotes?: boolean;
  includePresentationXml?: boolean;
}): Promise<ArrayBuffer> {
  const zip = new JSZip();
  if (opts.includePresentationXml !== false) {
    const sldSzTag = opts.includeSldSz
      ? '<p:sldSz cx="12192000" cy="6858000" type="screen16x9"/>'
      : '';
    zip.file(
      'ppt/presentation.xml',
      `<?xml version="1.0" encoding="UTF-8"?>
      <p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
                      xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
        <p:sldIdLst>
          <p:sldId id="256" r:id="rId1"/>
          <p:sldId id="257" r:id="rId2"/>
        </p:sldIdLst>
        ${sldSzTag}
      </p:presentation>`,
    );
    zip.file(
      'ppt/_rels/presentation.xml.rels',
      `<?xml version="1.0" encoding="UTF-8"?>
      <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
        <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
        <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
      </Relationships>`,
    );
  }
  zip.file('ppt/slides/slide1.xml', '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>');
  zip.file('ppt/slides/slide2.xml', '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>');

  if (opts.mismatchNotes) {
    // Slide 1 explicitly points to notesSlide3.xml; Slide 2 has no notesSlide relationship
    zip.file(
      'ppt/slides/_rels/slide1.xml.rels',
      `<?xml version="1.0" encoding="UTF-8"?>
      <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
        <Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide3.xml"/>
      </Relationships>`,
    );
    zip.file(
      'ppt/notesSlides/notesSlide3.xml',
      `<?xml version="1.0" encoding="UTF-8"?>
      <p:notes xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
               xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
        <p:cSld><p:spTree>
          <p:sp>
            <p:nvSpPr><p:cNvPr id="2" name="Notes Placeholder"/><p:cNvSpPr/><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr>
            <p:txBody>
              <a:p><a:r><a:t>Mapped via rels to slide one.</a:t></a:r></a:p>
              <a:p><a:r><a:t>Second line of note.</a:t></a:r></a:p>
            </p:txBody>
          </p:sp>
          <p:sp>
            <p:nvSpPr><p:cNvPr id="3" name="Slide Number"/><p:cNvSpPr/><p:nvPr><p:ph type="sldNum"/></p:nvPr></p:nvSpPr>
            <p:txBody><a:p><a:fld type="slidenum"><a:t>1</a:t></a:fld></a:p></p:txBody>
          </p:sp>
        </p:spTree></p:cSld>
      </p:notes>`,
    );
  }

  const u8 = await zip.generateAsync({ type: 'uint8array' });
  const copy = new Uint8Array(u8.byteLength);
  copy.set(u8);
  return copy.buffer;
}

describe('inspectPptx', () => {
  it('parses the real bundled sample-deck.pptx with 5 slides, 16:9 ratio, and speaker notes', async () => {
    const fileBuf = readFileSync(SAMPLE_PPTX_PATH);
    const copy = new Uint8Array(fileBuf.byteLength);
    copy.set(fileBuf);
    const ab = copy.buffer;

    const meta = await inspectPptx(ab, 'sample-deck.pptx');

    expect(meta.fileName).toBe('sample-deck.pptx');
    expect(meta.fileSize).toBe(fileBuf.byteLength);
    expect(meta.slideCount).toBe(5);
    expect(meta.aspectRatio).toBeCloseTo(16 / 9, 2);
    expect(meta.widthPt).toBeGreaterThan(600);
    expect(meta.heightPt).toBeGreaterThan(350);
    expect(meta.notes).toHaveLength(5);
    expect(meta.notes[0]).toContain('Welcome everyone');
    expect(meta.notes[3]).toContain('Chart.js');
  });

  it('rejects legacy binary .ppt OLE files with LEGACY_PPT code', async () => {
    const oleBytes = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00, 0x00]);

    await expect(inspectPptx(oleBytes.buffer, 'legacy.ppt')).rejects.toMatchObject({
      name: 'PptxValidationError',
      code: 'LEGACY_PPT',
    });
  });

  it('rejects non-ZIP data with INVALID_ZIP and non-PPTX ZIP with MISSING_PRESENTATION', async () => {
    const garbage = new TextEncoder().encode('not a zip file at all');
    await expect(inspectPptx(garbage.buffer, 'bad.pptx')).rejects.toBeInstanceOf(PptxValidationError);
    await expect(inspectPptx(garbage.buffer, 'bad.pptx')).rejects.toMatchObject({ code: 'INVALID_ZIP' });

    const missingPres = await buildSyntheticPptx({ includePresentationXml: false });
    await expect(inspectPptx(missingPres, 'empty.pptx')).rejects.toMatchObject({
      code: 'MISSING_PRESENTATION',
    });
  });

  it('falls back to 16:9 EMU when p:sldSz is omitted and resolves notes strictly via slide .rels', async () => {
    const ab = await buildSyntheticPptx({ includeSldSz: false, mismatchNotes: true });

    const meta = await inspectPptx(ab, 'mismatched.pptx');

    expect(meta.slideCount).toBe(2);
    expect(meta.widthEmu).toBe(9144000);
    expect(meta.heightEmu).toBe(5143500);
    expect(meta.aspectRatio).toBeCloseTo(16 / 9, 3);
    expect(meta.notes).toEqual(['Mapped via rels to slide one.\nSecond line of note.', '']);
  });
});

describe('parseSlideRange', () => {
  it('parses comma-separated ranges and deduplicates preserving order', () => {
    expect(parseSlideRange('1-3, 5', 6)).toEqual({ ok: true, indices: [0, 1, 2, 4] });
    expect(parseSlideRange('2, 2, 1-2', 5)).toEqual({ ok: true, indices: [1, 0] });
    expect(parseSlideRange('4', 5)).toEqual({ ok: true, indices: [3] });
  });

  it('rejects empty, reversed, zero, out-of-bounds, and non-numeric inputs', () => {
    expect(parseSlideRange('', 5).ok).toBe(false);
    expect(parseSlideRange('5-2', 5).ok).toBe(false);
    expect(parseSlideRange('0', 5).ok).toBe(false);
    expect(parseSlideRange('99', 5).ok).toBe(false);
    expect(parseSlideRange('abc', 5).ok).toBe(false);
    expect(parseSlideRange('1-3, foo', 5).ok).toBe(false);
  });
});

describe('formatBytes', () => {
  it('formats bytes cleanly across B, KB, and MB', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2.50 MB');
  });
});
