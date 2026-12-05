<div align="center">
  <a href="https://slidepress-pdf.harisharraz02.workers.dev">
    <img src="docs/logo.svg" alt="SlidePress PDF logo" width="76" height="76" />
  </a>

  <h1>SlidePress PDF</h1>

  <p>
    <strong>Browser-side PPTX to PDF print studio.</strong><br />
    Inspect live slide proofs, filter ranges, lay out handouts with speaker notes, and export print-ready PDFs locally without uploading a single byte.
  </p>

  <p>
    <a href="https://slidepress-pdf.harisharraz02.workers.dev"><img src="https://img.shields.io/badge/Live_Studio-slidepress--pdf.workers.dev-D94826?style=for-the-badge&logo=cloudflareworkers&logoColor=white" alt="Open SlidePress PDF Live Studio" /></a>
    <img src="https://img.shields.io/badge/Server_Uploads-0_Bytes-15803D?style=for-the-badge" alt="Zero server uploads" />
    <img src="https://img.shields.io/badge/React-19-161618?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-6-161618?style=for-the-badge&logo=typescript&logoColor=3178C6" alt="TypeScript 6" />
    <img src="https://img.shields.io/badge/Vite-8-161618?style=for-the-badge&logo=vite&logoColor=646CFF" alt="Vite 8" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4-161618?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8" alt="Tailwind CSS 4" />
  </p>

  <p>
    <a href="https://slidepress-pdf.harisharraz02.workers.dev"><strong>Launch Live Studio</strong></a>
    &nbsp;&middot;&nbsp;
    <a href="#visual-tour">Visual Tour</a>
    &nbsp;&middot;&nbsp;
    <a href="#capabilities">Capabilities</a>
    &nbsp;&middot;&nbsp;
    <a href="#presets-and-layouts">Presets &amp; Layouts</a>
    &nbsp;&middot;&nbsp;
    <a href="#architecture">Architecture</a>
    &nbsp;&middot;&nbsp;
    <a href="#local-development">Local Setup</a>
  </p>

  <br />

  <a href="https://slidepress-pdf.harisharraz02.workers.dev">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/studio-dark.png" />
      <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/studio-light.png" />
      <img src="docs/screenshots/studio-light.png" alt="SlidePress PDF Studio showing a 5-slide proof sheet and PDF export settings" width="100%" />
    </picture>
  </a>
</div>

<br />

Most online PowerPoint converters upload your slides to a remote queue, run headless office software on a rented machine, and email back a link. SlidePress cuts the server out completely. ZIP extraction, OOXML speaker-notes parsing, metric web font preloading, high-DPI Canvas rendering, and `pdf-lib` document assembly all run inside browser memory, served as static assets from Cloudflare Workers.

Want to inspect the output immediately? Open [slidepress-pdf.harisharraz02.workers.dev](https://slidepress-pdf.harisharraz02.workers.dev) and click **Try Sample Presentation** to load the bundled 5-slide widescreen deck featuring cover shapes, styled tables, a native Chart.js bar graph, and speaker notes on every slide.

---

## Visual Tour

| Dropzone Landing (Light) | Full-Screen Lightbox & Speaker Notes (Dark) |
| :---: | :---: |
| ![SlidePress PDF dropzone landing screen](docs/screenshots/landing-light.png) | ![SlidePress PDF high-resolution slide lightbox showing a native bar chart and speaker notes](docs/screenshots/lightbox-dark.png) |

<details>
<summary><strong>Compare Light and Dark Studio themes side by side</strong></summary>

<br />

| Editorial Paper (Light) | Charcoal Studio (Dark) |
| :---: | :---: |
| ![SlidePress PDF Studio in Light mode](docs/screenshots/studio-light.png) | ![SlidePress PDF Studio in Dark mode](docs/screenshots/studio-dark.png) |

</details>

---

## Capabilities

### Interactive Proof Sheet & Lightbox
Every dropped deck streams `480px` slide thumbnails progressively in the background so you can review framing before exporting. Toggle individual slides, click **Select All** or **Clear**, filter with validated ranges like `1-3, 5`, or shift slides earlier and later with one-click order reset. Clicking the expand icon opens a full-screen lightbox that sharpens the frame to `1440px` on demand alongside that slide's extracted speaker notes.

### Multi-Deck Batch Queue
Load several `.pptx` decks into the top queue bar and customize slide selections or ordering independently for each file. When more than one deck is queued, export everything at once as a single combined PDF (`SlidePress-Merged-Decks.pdf`) or a DEFLATE-compressed `.zip` archive (`SlidePress-Batch-PDFs.zip`) containing individual PDFs with automatically deduplicated filenames.

### Metric-Compatible Fonts & Native Charts
Before painting the first slide, SlidePress preloads `Carlito` (Calibri metric match), `Caladea` (Cambria), `Arimo` (Arial), and `Tinos` (Times New Roman) with a `2.5s` timeout guard. Combined with `pptxviewjs`, `jszip`, and `chart.js`, slide tables, shapes, and native charts keep clean line wrapping and crisp labels without relying on server-side font packs.

### Local Privacy by Construction
Confidential pitch decks and internal reviews stay strictly inside browser RAM from file selection to local Blob download. There is no backend API, no file upload endpoint, and no telemetry pipeline.

---

## Presets and Layouts

### Render Quality Presets

| Preset | Canvas Width | Encoding | Best For |
| :--- | :--- | :--- | :--- |
| **Compact** | `1280px` | JPEG (80%) | Email attachments and quick chat sharing |
| **Balanced HD** *(default)* | `1920px` | JPEG (92%) | Everyday client decks and digital review |
| **Print Lossless** | `2560px` | PNG (lossless) | Archival handouts, fine tables, and print shops |

### Page Formats & Print Controls

| Control | Options | Behavior |
| :--- | :--- | :--- |
| **Page Format** | `Match Slide`, `A4`, `US Letter` | Preserves exact OOXML slide dimensions (`EMU / 12700` pt), or fits onto `595.28 x 841.89 pt` (A4) or `612 x 792 pt` (US Letter) |
| **Handout Grid** | `1 / Page`, `2-Up`, `4-Up` | Enabling `2-Up`, `4-Up`, or speaker notes automatically switches `Match Slide` to A4 paper so sheets lay out cleanly |
| **Orientation** | `Auto`, `Landscape`, `Portrait` | `Auto` picks portrait for speaker notes and 2-up stacked sheets, and matches the slide aspect ratio otherwise |
| **Speaker Notes** | Toggle (`1 / Page` mode) | Renders extracted OOXML speaker notes beneath each slide through a WinAnsi text sanitizer so special punctuation never breaks standard PDF fonts |
| **Slide / Page Numbers** | Toggle | Draws a dark translucent pill badge on zero-margin slides, or a subtle right-aligned footer when page margins are enabled |
| **Page Margins** | Toggle | Applies `24 pt` margins on exact-slide exports and `32 pt` margins on paper and handout sheets |

---

## Architecture

```mermaid
flowchart LR
    A[".pptx File(s)"] --> B["pptxMeta.ts<br/>OLE2 check, JSZip & OOXML notes"]
    B --> C["fonts.ts<br/>Preload Carlito, Caladea, Arimo, Tinos"]
    C --> D["slideRenderer.ts<br/>Queued pptxviewjs + Chart.js Canvas"]
    D --> E["SlideGrid & Lightbox<br/>Proof, filter ranges, reorder"]
    E --> F["pdfBuilder.ts<br/>pdf-lib layout & WinAnsi notes"]
    F --> G["PDF or Batch .zip<br/>Local Blob download"]
```

Key implementation details built into the pipeline:

- `src/lib/slideRenderer.ts` routes every canvas render through a shared module-level promise queue so concurrent thumbnail streams and multi-deck batch exports never collide on `pptxviewjs` global chart hooks.
- Between `480px` thumbnail passes and `2560px` export passes, the renderer clears inline CSS dimensions written by `pptxviewjs` so final PDF frames never clamp down to thumbnail width.
- `src/lib/pptxMeta.ts` resolves slide order through `ppt/presentation.xml` and `ppt/_rels/presentation.xml.rels`, then follows each slide's `.rels` `/notesSlide` link while filtering out slide-number, header, and footer placeholders.
- Incoming files are checked at byte 0 for the 8-byte OLE2 compound header (`D0 CF 11 E0 A1 B1 1A E1`) to flag legacy PowerPoint 97-2003 `.ppt` files before ZIP parsing starts.

---

## Keyboard Shortcuts & Compatibility

### Lightbox Controls

| Key | Action |
| :--- | :--- |
| `ArrowLeft` / `ArrowRight` | Step to the previous or next slide in current export order |
| `Esc` | Close the full-screen lightbox or completed export modal |

### Compatibility Notes

- Supports modern Office Open XML (`.pptx`) decks. Legacy binary `.ppt` (PowerPoint 97-2003) files are detected and flagged so you can re-save them as `.pptx` in PowerPoint, LibreOffice, or Google Slides.
- Exotic PowerPoint features (SmartArt, 3D WordArt, embedded VBA macros, or uninstalled proprietary local fonts) may fall back slightly compared to desktop PowerPoint.

---

## Local Development

Requires **Node.js 20+**.

```bash
git clone https://github.com/risterz/slidepress-pdf.git
cd slidepress-pdf
npm install
npm run dev
```

### Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start the local Vite development server |
| `npm test` | Run the 29 Vitest unit tests across metadata, fonts, renderer, and PDF builder |
| `npm run build` | Type-check with TypeScript (`tsc`) and build the static bundle into `dist/` |
| `npm run preview` | Serve the built production bundle locally |
| `npm run gen:sample` | Regenerate `public/sample-deck.pptx` from `scripts/generate-sample-deck.mjs` |
| `npm run deploy` | Build and deploy manually with `wrangler deploy` |

### Project Structure

```text
slidepress-pdf/
├── docs/
│   ├── logo.svg                    # Vector brand mark
│   └── screenshots/                # Light & dark studio captures
├── public/
│   └── sample-deck.pptx            # Bundled 5-slide sample presentation
├── scripts/
│   └── generate-sample-deck.mjs    # PptxGenJS generator for the sample deck
├── src/
│   ├── components/                 # Header, DropzoneLanding, DeckQueueBar, SlideGrid, SlideLightbox, ExportPanel, ConversionModal
│   ├── lib/
│   │   ├── fonts.ts                # Metric font preloader with timeout guard
│   │   ├── pptxMeta.ts             # OLE2 check, OOXML parser, speaker notes, range filter
│   │   ├── slideRenderer.ts        # Shared-mutex high-DPI Canvas + Chart.js renderer
│   │   ├── pdfBuilder.ts           # Multi-layout pdf-lib compiler, WinAnsi sanitizer, ZIP bundler
│   │   └── __tests__/              # 29 Vitest unit tests across all 4 core modules
│   ├── App.tsx
│   ├── index.css                   # Light/dark studio tokens & Tailwind CSS v4 setup
│   └── types.ts
└── wrangler.jsonc                  # Cloudflare Workers Static Assets config
```

### Deployment

Configured for **Cloudflare Workers Static Assets** via `wrangler.jsonc` (`assets.directory: "./dist"` with single-page-application fallback) and connected to **Cloudflare Workers Builds** on `main` (`npm run build`, then `npx wrangler deploy`). Every push to `main` builds and publishes directly to [slidepress-pdf.harisharraz02.workers.dev](https://slidepress-pdf.harisharraz02.workers.dev).
