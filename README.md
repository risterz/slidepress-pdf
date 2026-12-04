# SlidePress PDF

Convert PowerPoint (`.pptx`) presentations into print-ready PDFs 100% locally in your browser — zero server uploads, zero cold starts, deployed on Cloudflare Workers Static Assets.

**Live demo:** https://slidepress-pdf.harisharraz02.workers.dev

## Features

- **100% client-side privacy:** All OOXML inspection, slide rendering, and PDF generation run strictly inside browser memory.
- **High-DPI canvas rendering:** Uses `pptxviewjs`, `jszip`, and `chart.js` with preloaded metric-compatible web fonts (`Carlito`, `Caladea`, `Arimo`, `Tinos`) for faithful text wrapping, tables, shapes, and native charts.
- **Interactive slide proof sheet:** Live thumbnail grid, individual slide selection, slide range filter (`1-3, 5`), slide reordering, and a keyboard-navigable full-screen lightbox with speaker notes.
- **Flexible PDF layouts:** Exact slide dimensions, A4 or US Letter (Auto / Landscape / Portrait), `1`, `2`, or `4` slides per page handouts, optional speaker notes, slide/page numbers, and margins.
- **Render quality presets:** Compact (`1280px` JPEG), Balanced HD (`1920px` JPEG), and Print Lossless (`2560px` PNG).
- **Multi-deck batch conversion:** Load multiple `.pptx` decks and export as one merged PDF or a `.zip` bundle of individual PDFs.
- **Built-in sample deck:** Test every feature immediately via the bundled 5-slide sample presentation (`public/sample-deck.pptx`).

## Compatibility Note

- Supports modern Office Open XML (`.pptx`) files. Legacy binary `.ppt` (PowerPoint 97-2003) files are detected and flagged so you can re-save them as `.pptx`.
- Exotic PowerPoint features (SmartArt, 3D WordArt, embedded macros, or uninstalled proprietary Windows fonts) may fall back slightly compared to desktop PowerPoint.

## Local Development

```bash
npm install
npm run dev
```

### Scripts

- `npm run dev` — Start Vite dev server
- `npm test` — Run Vitest unit test suite
- `npm run build` — Type-check with TypeScript and build production bundle (`dist/`)
- `npm run gen:sample` — Regenerate `public/sample-deck.pptx`
- `npm run deploy` — Build and deploy manually via `wrangler deploy`

## Deployment

Connected to **Cloudflare Workers Builds** on `main` (`npm run build` → `npx wrangler deploy`). Every push to `main` automatically builds and deploys to https://slidepress-pdf.harisharraz02.workers.dev.
