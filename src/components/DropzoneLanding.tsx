import { useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  FileSpreadsheet,
  Files,
  Info,
  Layers,
  Loader2,
  Shield,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';

interface DropzoneLandingProps {
  onFilesSelected: (files: File[]) => void;
  onLoadSample: () => void;
  isLoadingSample: boolean;
  isIngesting: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
}

export function DropzoneLanding({
  onFilesSelected,
  onLoadSample,
  isLoadingSample,
  isIngesting,
  errorMessage,
  onDismissError,
}: DropzoneLandingProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    onFilesSelected(Array.from(fileList));
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono-tabular text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-primary)]">
          Private · Instant · Zero Uploads
        </p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl sm:leading-[1.1]">
          Turn PowerPoint decks into print-ready PDFs.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
          Drop one or more <code className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-sm font-medium text-[var(--ink-primary)]">.pptx</code> files to inspect live slide proofs, pick exact slide ranges, add speaker notes or handout grids, and export straight from your browser.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mx-auto mt-6 flex max-w-2xl items-start justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3.5 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="shrink-0 rounded px-2 py-0.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-900/50 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragActive(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsDragActive(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragActive(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`mx-auto mt-8 max-w-2xl rounded-2xl border-2 border-dashed p-8 text-center transition-all sm:p-12 ${
          isDragActive
            ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
            : 'border-[var(--border-strong)] bg-[var(--surface-card)] hover:border-[var(--accent-primary)]/70'
        } slide-paper-shadow`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
          multiple
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
          className="sr-only"
          aria-label="Choose PowerPoint PPTX files"
        />

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
          <Upload className="h-7 w-7" aria-hidden="true" />
        </div>

        <h2 className="mt-5 text-lg font-bold text-[var(--ink-primary)] sm:text-xl">
          {isDragActive ? 'Release to open presentations' : 'Drop .pptx files here'}
        </h2>
        <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
          Supports single decks or multi-file batch conversion. Files stay on your device.
        </p>

        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            disabled={isIngesting || isLoadingSample}
            onClick={() => inputRef.current?.click()}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:w-auto cursor-pointer"
          >
            {isIngesting && !isLoadingSample ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-4 w-4" aria-hidden="true" />
            )}
            {isIngesting && !isLoadingSample ? 'Opening Presentation...' : 'Select .pptx Files'}
          </button>

          <button
            type="button"
            onClick={onLoadSample}
            disabled={isLoadingSample || isIngesting}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-60 sm:w-auto cursor-pointer"
          >
            {isLoadingSample ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <BookOpen className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            )}
            {isLoadingSample ? 'Loading Sample...' : 'Try Sample Presentation'}
          </button>
        </div>
      </div>

      <section aria-label="Capabilities" className="mx-auto mt-14 max-w-4xl">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="studio-card rounded-xl p-5">
            <SlidersHorizontal className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-bold text-[var(--ink-primary)]">
              Slide picker & range filter
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Inspect every slide before exporting. Filter by range like <span className="font-mono-tabular text-xs">1-3, 5</span>, toggle slides, or reorder frames.
            </p>
          </div>

          <div className="studio-card rounded-xl p-5">
            <Layers className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-bold text-[var(--ink-primary)]">
              Handouts & speaker notes
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Export exact 16:9 / 4:3 slides, or format A4 and US Letter handouts with 1, 2, or 4 slides per page plus speaker notes.
            </p>
          </div>

          <div className="studio-card rounded-xl p-5">
            <Files className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-bold text-[var(--ink-primary)]">
              Multi-deck batch export
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Queue several presentations at once and compile them into one merged PDF or a single ZIP archive of individual PDFs.
            </p>
          </div>

          <div className="studio-card rounded-xl p-5">
            <FileSpreadsheet className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-bold text-[var(--ink-primary)]">
              Tables, charts & metric fonts
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Preloads metric-compatible Carlito, Caladea, Arimo, and Tinos fonts alongside Canvas tables and Chart.js graphs.
            </p>
          </div>

          <div className="studio-card rounded-xl p-5">
            <Shield className="h-5 w-5 text-[var(--success-ink)]" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-bold text-[var(--ink-primary)]">
              Strict client-side privacy
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Nothing leaves your browser tab. Confidential pitch decks and internal reports convert strictly in local memory.
            </p>
          </div>

          <div className="studio-card rounded-xl p-5">
            <Info className="h-5 w-5 text-[var(--ink-muted)]" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-bold text-[var(--ink-primary)]">
              Compatibility note
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Accepts modern <code className="text-xs">.pptx</code> files (not legacy binary <code className="text-xs">.ppt</code>). Exotic SmartArt, 3D effects, or custom local fonts may fall back slightly.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
