import { Download, FileArchive, Files } from 'lucide-react';
import type {
  BatchMode,
  ExportSettings,
  PageOrientation,
  PageSizeMode,
  PptxMetadata,
  QualityPreset,
  SlidesPerPage,
} from '../types';
import { resolveEffectivePageSpec } from '../lib/pdfBuilder';
import { QUALITY_CONFIG } from '../lib/slideRenderer';

interface ExportPanelProps {
  settings: ExportSettings;
  onChange: (patch: Partial<ExportSettings>) => void;
  activeMetadata: PptxMetadata;
  selectedCount: number;
  deckCount: number;
  totalSelectedAcrossDecks: number;
  batchMode: BatchMode;
  onBatchModeChange: (mode: BatchMode) => void;
  onConvertCurrent: () => void;
  onConvertAll: () => void;
  isConverting: boolean;
}

const PAGE_SIZES: Array<{ value: PageSizeMode; label: string }> = [
  { value: 'slide', label: 'Match Slide' },
  { value: 'a4', label: 'A4' },
  { value: 'letter', label: 'US Letter' },
];

const ORIENTATIONS: Array<{ value: PageOrientation; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'landscape', label: 'Landscape' },
  { value: 'portrait', label: 'Portrait' },
];

const SLIDES_PER_PAGE: SlidesPerPage[] = [1, 2, 4];
const QUALITIES: QualityPreset[] = ['compact', 'balanced', 'lossless'];

export function ExportPanel({
  settings,
  onChange,
  activeMetadata,
  selectedCount,
  deckCount,
  totalSelectedAcrossDecks,
  batchMode,
  onBatchModeChange,
  onConvertCurrent,
  onConvertAll,
  isConverting,
}: ExportPanelProps) {
  const effectiveSpec = resolveEffectivePageSpec(
    settings,
    activeMetadata.widthPt,
    activeMetadata.heightPt,
  );
  const estimatedPages =
    selectedCount > 0 ? Math.ceil(selectedCount / effectiveSpec.effectiveSlidesPerPage) : 0;
  const hasAnyNotes = activeMetadata.notes.some((n) => n.trim().length > 0);
  const notesDisabled = settings.slidesPerPage > 1;
  const orientationDisabled = effectiveSpec.isExactSlide;

  return (
    <aside aria-label="PDF export settings" className="studio-card h-fit rounded-2xl p-5 lg:sticky lg:top-20">
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3.5">
        <h2 className="text-base font-bold text-[var(--ink-primary)]">PDF Export Settings</h2>
        <span className="font-mono-tabular rounded bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
          {estimatedPages} {estimatedPages === 1 ? 'page' : 'pages'}
        </span>
      </div>

      <div className="mt-4 space-y-5">
        {/* Filename */}
        <div>
          <label htmlFor="pdf-filename" className="block text-xs font-semibold text-[var(--ink-secondary)]">
            Output Filename
          </label>
          <div className="mt-1.5 flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] focus-within:border-[var(--accent-primary)]">
            <input
              id="pdf-filename"
              type="text"
              value={settings.filename.replace(/\.pdf$/i, '')}
              onChange={(e) => {
                const raw = e.target.value;
                onChange({ filename: raw ? `${raw}.pdf` : '' });
              }}
              placeholder="presentation"
              className="min-h-10 w-full bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)] focus:outline-none"
            />
            <span className="font-mono-tabular shrink-0 pr-3 text-xs font-semibold text-[var(--ink-muted)]">
              .pdf
            </span>
          </div>
        </div>

        {/* Page Size */}
        <div>
          <span className="block text-xs font-semibold text-[var(--ink-secondary)]">Page Format</span>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {PAGE_SIZES.map((item) => {
              const active = settings.pageSize === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => onChange({ pageSize: item.value })}
                  aria-pressed={active}
                  className={`min-h-9 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          {settings.pageSize === 'slide' && !effectiveSpec.isExactSlide && (
            <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
              Auto-formatted onto A4 paper to fit {effectiveSpec.showNotes ? 'speaker notes' : `${effectiveSpec.effectiveSlidesPerPage} slides per page`}.
            </p>
          )}
        </div>

        {/* Slides per Page */}
        <div>
          <span className="block text-xs font-semibold text-[var(--ink-secondary)]">
            Slides per Page (Handout)
          </span>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {SLIDES_PER_PAGE.map((count) => {
              const active = settings.slidesPerPage === count;
              return (
                <button
                  key={count}
                  type="button"
                  onClick={() =>
                    onChange({
                      slidesPerPage: count,
                      includeSpeakerNotes: count > 1 ? false : settings.includeSpeakerNotes,
                    })
                  }
                  aria-pressed={active}
                  className={`font-mono-tabular min-h-9 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {count === 1 ? '1 / Page' : `${count}-Up`}
                </button>
              );
            })}
          </div>
        </div>

        {/* Orientation */}
        <div>
          <span className="block text-xs font-semibold text-[var(--ink-secondary)]">Orientation</span>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {ORIENTATIONS.map((item) => {
              const active = settings.orientation === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  disabled={orientationDisabled}
                  onClick={() => onChange({ orientation: item.value })}
                  aria-pressed={active}
                  className={`min-h-9 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40 cursor-pointer ${
                    active && !orientationDisabled
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quality Preset */}
        <div>
          <span className="block text-xs font-semibold text-[var(--ink-secondary)]">Render Quality</span>
          <div className="mt-1.5 space-y-1.5">
            {QUALITIES.map((q) => {
              const cfg = QUALITY_CONFIG[q];
              const active = settings.quality === q;
              return (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChange({ quality: q })}
                  aria-pressed={active}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div>
                    <div
                      className={`text-xs font-bold ${
                        active ? 'text-[var(--accent-primary)]' : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      {cfg.label}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)]">{cfg.description}</div>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]'
                        : 'border-[var(--border-strong)]'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-4">
          <label className="flex items-center justify-between gap-3 text-xs font-medium text-[var(--ink-primary)] cursor-pointer">
            <span>Include Slide / Page Numbers</span>
            <input
              type="checkbox"
              checked={settings.includeSlideNumbers}
              onChange={(e) => onChange({ includeSlideNumbers: e.target.checked })}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
          </label>

          <label
            className={`flex items-center justify-between gap-3 text-xs font-medium ${
              notesDisabled
                ? 'text-[var(--ink-muted)] opacity-60 cursor-not-allowed'
                : 'text-[var(--ink-primary)] cursor-pointer'
            }`}
          >
            <div>
              <div>Include Speaker Notes</div>
              <div className="text-[11px] font-normal text-[var(--ink-muted)]">
                {notesDisabled
                  ? 'Available in 1-slide-per-page mode'
                  : hasAnyNotes
                    ? 'Notes found in this deck'
                    : 'No speaker notes detected in deck'}
              </div>
            </div>
            <input
              type="checkbox"
              disabled={notesDisabled}
              checked={settings.includeSpeakerNotes && !notesDisabled}
              onChange={(e) => onChange({ includeSpeakerNotes: e.target.checked })}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-xs font-medium text-[var(--ink-primary)] cursor-pointer">
            <span>Add Page Margins</span>
            <input
              type="checkbox"
              checked={settings.includeMargins}
              onChange={(e) => onChange({ includeMargins: e.target.checked })}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
          </label>
        </div>

        {/* Primary Action */}
        <div className="border-t border-[var(--border-hairline)] pt-4 space-y-3">
          <button
            type="button"
            disabled={isConverting || selectedCount === 0}
            onClick={onConvertCurrent}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-45 cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {selectedCount === 0
              ? 'Select Slides to Convert'
              : `Convert ${selectedCount} ${selectedCount === 1 ? 'Slide' : 'Slides'} to PDF`}
          </button>

          {deckCount > 1 && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--ink-primary)]">
                  Batch Queue ({deckCount} decks)
                </span>
                <div className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => onBatchModeChange('merged')}
                    className={`rounded px-2 py-1 font-semibold cursor-pointer ${
                      batchMode === 'merged'
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    Merged PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => onBatchModeChange('zip')}
                    className={`rounded px-2 py-1 font-semibold cursor-pointer ${
                      batchMode === 'zip'
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    ZIP Bundle
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={isConverting || totalSelectedAcrossDecks === 0}
                onClick={onConvertAll}
                className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] disabled:opacity-45 cursor-pointer"
              >
                {batchMode === 'zip' ? (
                  <FileArchive className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                ) : (
                  <Files className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                )}
                Convert All {deckCount} Decks ({batchMode === 'zip' ? '.zip' : '1 PDF'})
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
