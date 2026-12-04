import PptxGenJS from 'pptxgenjs';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '../public');
const outFile = path.join(outDir, 'sample-deck.pptx');

mkdirSync(outDir, { recursive: true });

const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_16x9';
pptx.author = 'SlidePress PDF';
pptx.title = 'Q4 Product Launch Review';
pptx.subject = 'Sample presentation demonstrating shapes, tables, charts, and speaker notes';

// Palette: warm editorial paper + deep charcoal + vermilion accent
const PAPER = 'F7F6F2';
const CHARCOAL = '161618';
const SLATE = '52525B';
const VERMILION = 'D94826';
const SOFT_SAND = 'EDEAE1';
const WHITE = 'FFFFFF';
const TEAL = '0F766E';

// Slide 1: Cover
{
  const slide = pptx.addSlide();
  slide.background = { color: CHARCOAL };
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.28,
    h: 5.625,
    fill: { color: VERMILION },
    line: { color: VERMILION },
  });
  slide.addText('QUARTERLY BRIEFING · SAMPLE DECK', {
    x: 0.9,
    y: 1.0,
    w: 8.2,
    h: 0.4,
    fontFace: 'Carlito',
    fontSize: 12,
    bold: true,
    color: 'F28A6D',
    charSpacing: 3,
  });
  slide.addText('Q4 Product Launch\n& Print Architecture', {
    x: 0.9,
    y: 1.55,
    w: 8.4,
    h: 2.0,
    fontFace: 'Carlito',
    fontSize: 40,
    bold: true,
    color: WHITE,
    lineSpacingMultiple: 1.15,
  });
  slide.addText('Demonstrating high-DPI canvas rendering, typography, tables, native charts, and speaker notes converted 100% locally in your browser.', {
    x: 0.9,
    y: 3.65,
    w: 7.4,
    h: 0.9,
    fontFace: 'Carlito',
    fontSize: 15,
    color: 'D4D4D8',
  });
  slide.addShape(pptx.ShapeType.line, {
    x: 0.9,
    y: 4.85,
    w: 8.4,
    h: 0,
    line: { color: '3F3F46', width: 1 },
  });
  slide.addText('SlidePress PDF Studio  |  16:9 Widescreen  |  5 Slides', {
    x: 0.9,
    y: 5.0,
    w: 8.4,
    h: 0.35,
    fontFace: 'Carlito',
    fontSize: 11,
    color: 'A1A1AA',
  });
  slide.addNotes(
    'Welcome everyone! This sample deck tests cover backgrounds, geometric bars, multi-line typography, tables, native charts, and speaker notes during PPTX-to-PDF export.'
  );
}

// Slide 2: Agenda & Highlights
{
  const slide = pptx.addSlide();
  slide.background = { color: PAPER };
  slide.addText('01 / EXECUTIVE SUMMARY', {
    x: 0.7,
    y: 0.5,
    w: 5,
    h: 0.35,
    fontFace: 'Carlito',
    fontSize: 11,
    bold: true,
    color: VERMILION,
    charSpacing: 2,
  });
  slide.addText('Key Milestones Shipped This Quarter', {
    x: 0.7,
    y: 0.85,
    w: 8.6,
    h: 0.6,
    fontFace: 'Carlito',
    fontSize: 28,
    bold: true,
    color: CHARCOAL,
  });

  const cards = [
    {
      num: '100%',
      title: 'Local Processing',
      body: 'Zero cloud uploads. Slides stay inside browser memory from open to export.',
      accent: VERMILION,
    },
    {
      num: '3x',
      title: 'Flexible Layouts',
      body: 'Switch between exact slide size, A4/Letter sheets, and 2-up or 4-up handouts.',
      accent: TEAL,
    },
    {
      num: '2560px',
      title: 'Print-Grade Output',
      body: 'High-DPI canvas rendering keeps diagrams, charts, and small table labels sharp.',
      accent: CHARCOAL,
    },
  ];

  cards.forEach((card, idx) => {
    const x = 0.7 + idx * 2.95;
    slide.addShape(pptx.ShapeType.roundRect, {
      x,
      y: 1.75,
      w: 2.75,
      h: 3.15,
      rectRadius: 0.08,
      fill: { color: WHITE },
      line: { color: 'DDD8CC', width: 1 },
    });
    slide.addShape(pptx.ShapeType.rect, {
      x,
      y: 1.75,
      w: 2.75,
      h: 0.08,
      fill: { color: card.accent },
      line: { color: card.accent },
    });
    slide.addText(card.num, {
      x: x + 0.22,
      y: 2.05,
      w: 2.3,
      h: 0.65,
      fontFace: 'Carlito',
      fontSize: 30,
      bold: true,
      color: card.accent,
    });
    slide.addText(card.title, {
      x: x + 0.22,
      y: 2.78,
      w: 2.3,
      h: 0.4,
      fontFace: 'Carlito',
      fontSize: 16,
      bold: true,
      color: CHARCOAL,
    });
    slide.addText(card.body, {
      x: x + 0.22,
      y: 3.25,
      w: 2.3,
      h: 1.4,
      fontFace: 'Carlito',
      fontSize: 12.5,
      color: SLATE,
      lineSpacingMultiple: 1.25,
    });
  });

  slide.addNotes(
    'Highlight the three core pillars: local privacy, flexible paper and handout layouts, and crisp 2560px print resolution.'
  );
}

// Slide 3: Styled Comparison Table
{
  const slide = pptx.addSlide();
  slide.background = { color: PAPER };
  slide.addText('02 / EXPORT PRESETS', {
    x: 0.7,
    y: 0.5,
    w: 5,
    h: 0.35,
    fontFace: 'Carlito',
    fontSize: 11,
    bold: true,
    color: VERMILION,
    charSpacing: 2,
  });
  slide.addText('Choosing the Right PDF Export Mode', {
    x: 0.7,
    y: 0.85,
    w: 8.6,
    h: 0.55,
    fontFace: 'Carlito',
    fontSize: 26,
    bold: true,
    color: CHARCOAL,
  });

  const rows = [
    [
      { text: 'Preset', options: { bold: true, color: WHITE, fill: { color: CHARCOAL } } },
      { text: 'Resolution', options: { bold: true, color: WHITE, fill: { color: CHARCOAL } } },
      { text: 'Encoding', options: { bold: true, color: WHITE, fill: { color: CHARCOAL } } },
      { text: 'Best For', options: { bold: true, color: WHITE, fill: { color: CHARCOAL } } },
    ],
    [
      { text: 'Compact', options: { bold: true, color: CHARCOAL } },
      { text: '1280 x 720 px' },
      { text: 'JPEG (80%)' },
      { text: 'Email attachments & quick chat sharing' },
    ],
    [
      { text: 'Balanced HD', options: { bold: true, color: VERMILION } },
      { text: '1920 x 1080 px' },
      { text: 'JPEG (92%)' },
      { text: 'Everyday client decks & digital review' },
    ],
    [
      { text: 'Print Lossless', options: { bold: true, color: CHARCOAL } },
      { text: '2560 x 1440 px' },
      { text: 'PNG Lossless' },
      { text: 'Archival handouts, fine tables & print shops' },
    ],
  ];

  slide.addTable(rows, {
    x: 0.7,
    y: 1.7,
    w: 8.6,
    colW: [1.8, 1.8, 1.7, 3.3],
    rowH: [0.55, 0.72, 0.72, 0.72],
    fontFace: 'Carlito',
    fontSize: 13,
    color: CHARCOAL,
    fill: { color: WHITE },
    border: { type: 'solid', pt: 1, color: 'D6D1C4' },
    valign: 'middle',
    margin: [6, 10, 6, 10],
  });

  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.7,
    y: 4.55,
    w: 8.6,
    h: 0.65,
    rectRadius: 0.05,
    fill: { color: SOFT_SAND },
    line: { color: 'DDD8CC', width: 1 },
  });
  slide.addText(
    'Tip: Enable Speaker Notes in the right panel to automatically format slides onto A4 or Letter handout pages with notes beneath each frame.',
    {
      x: 0.9,
      y: 4.65,
      w: 8.2,
      h: 0.45,
      fontFace: 'Carlito',
      fontSize: 11.5,
      color: SLATE,
      valign: 'middle',
    }
  );

  slide.addNotes(
    'Walk through the three quality presets. Balanced HD is the recommended default for most presentations, while Print Lossless uses uncompressed PNG frames.'
  );
}

// Slide 4: Native Chart
{
  const slide = pptx.addSlide();
  slide.background = { color: PAPER };
  slide.addText('03 / QUARTERLY ADOPTION', {
    x: 0.7,
    y: 0.5,
    w: 5,
    h: 0.35,
    fontFace: 'Carlito',
    fontSize: 11,
    bold: true,
    color: VERMILION,
    charSpacing: 2,
  });
  slide.addText('Regional Deck Output by Quarter (Sample Data)', {
    x: 0.7,
    y: 0.85,
    w: 8.6,
    h: 0.55,
    fontFace: 'Carlito',
    fontSize: 25,
    bold: true,
    color: CHARCOAL,
  });

  slide.addChart(
    pptx.ChartType.bar,
    [
      { name: 'Standard Slide PDF', labels: ['Q1', 'Q2', 'Q3', 'Q4'], values: [42, 58, 74, 96] },
      { name: 'Handout & Notes PDF', labels: ['Q1', 'Q2', 'Q3', 'Q4'], values: [24, 35, 49, 68] },
    ],
    {
      x: 0.7,
      y: 1.6,
      w: 8.6,
      h: 3.55,
      barDir: 'col',
      barGrouping: 'clustered',
      chartColors: [VERMILION, TEAL],
      showLegend: true,
      legendPos: 'b',
      showValue: true,
      valAxisMaxVal: 110,
      catAxisLabelColor: CHARCOAL,
      valAxisLabelColor: SLATE,
      chartArea: { fill: { color: WHITE }, border: { color: 'DDD8CC', pt: 1 } },
    }
  );

  slide.addNotes(
    'This slide verifies native PowerPoint bar chart rendering via Chart.js inside the browser canvas renderer.'
  );
}

// Slide 5: Closing Roadmap
{
  const slide = pptx.addSlide();
  slide.background = { color: CHARCOAL };
  slide.addText('04 / NEXT STEPS', {
    x: 0.8,
    y: 0.65,
    w: 5,
    h: 0.35,
    fontFace: 'Carlito',
    fontSize: 11,
    bold: true,
    color: 'F28A6D',
    charSpacing: 2,
  });
  slide.addText('Ready to Proof and Export', {
    x: 0.8,
    y: 1.05,
    w: 8.4,
    h: 0.65,
    fontFace: 'Carlito',
    fontSize: 32,
    bold: true,
    color: WHITE,
  });

  const steps = [
    'Select or deselect individual slides in the thumbnail grid, or filter with ranges like 1-3, 5.',
    'Reorder slides with arrow controls before compiling your final PDF.',
    'Drop multiple .pptx files at once to merge them into one PDF or export a batch ZIP archive.',
  ];

  steps.forEach((step, idx) => {
    const y = 2.0 + idx * 0.95;
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.8,
      y,
      w: 0.48,
      h: 0.48,
      rectRadius: 0.1,
      fill: { color: VERMILION },
      line: { color: VERMILION },
    });
    slide.addText(String(idx + 1), {
      x: 0.8,
      y,
      w: 0.48,
      h: 0.48,
      align: 'center',
      valign: 'middle',
      fontFace: 'Carlito',
      fontSize: 15,
      bold: true,
      color: WHITE,
    });
    slide.addText(step, {
      x: 1.48,
      y: y + 0.04,
      w: 7.7,
      h: 0.5,
      fontFace: 'Carlito',
      fontSize: 14.5,
      color: 'E4E4E7',
      valign: 'middle',
    });
  });

  slide.addNotes(
    'Closing slide summarizing interactive features: selective range export, slide reordering, and multi-deck batch conversion.'
  );
}

await pptx.writeFile({ fileName: outFile });
console.log(`Generated sample presentation: ${outFile}`);
