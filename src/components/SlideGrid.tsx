import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Maximize2,
  RotateCcw,
  StickyNote,
} from 'lucide-react';
import type { DeckItem } from '../types';
import { parseSlideRange } from '../lib/pptxMeta';

interface SlideGridProps {
  deck: DeckItem;
  onToggleSlide: (slideIndex: number) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onApplyRange: (indices: number[]) => void;
  onMoveSlide: (orderPosition: number, direction: -1 | 1) => void;
  onResetOrder: () => void;
  onOpenLightbox: (orderPosition: number) => void;
}

export function SlideGrid({
  deck,
  onToggleSlide,
  onSelectAll,
  onClearSelection,
  onApplyRange,
  onMoveSlide,
  onResetOrder,
  onOpenLightbox,
}: SlideGridProps) {
  const [rangeInput, setRangeInput] = useState('');
  const [rangeError, setRangeError] = useState<string | null>(null);

  const isReordered = deck.slideOrder.some((slideIdx, pos) => slideIdx !== pos);
  const ratioLabel = `${Math.round(deck.metadata.widthPt)}×${Math.round(deck.metadata.heightPt)} pt`;
  const renderedCount = Object.keys(deck.thumbnails).length;

  const handleApplyRange = (e: React.FormEvent) => {
    e.preventDefault();
    const res = parseSlideRange(rangeInput, deck.metadata.slideCount);
    if (!res.ok) {
      setRangeError(res.error);
      return;
    }
    setRangeError(null);
    onApplyRange(res.indices);
  };

  return (
    <section aria-label="Slide proof sheet" className="space-y-4">
      <div className="studio-card rounded-xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-sm font-bold text-[var(--ink-primary)]">
              Slide Proof Sheet
            </h2>
            <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
              {deck.selectedSlides.size} of {deck.metadata.slideCount} selected · {ratioLabel}
            </span>
            {renderedCount < deck.metadata.slideCount && (
              <span className="font-mono-tabular rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]">
                Rendering previews {renderedCount}/{deck.metadata.slideCount}...
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRangeError(null);
                setRangeInput('');
                onSelectAll();
              }}
              className="min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={() => {
                setRangeError(null);
                setRangeInput('');
                onClearSelection();
              }}
              className="min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              Clear
            </button>
            {isReordered && (
              <button
                type="button"
                onClick={onResetOrder}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Order
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleApplyRange} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <label htmlFor="slide-range-input" className="shrink-0 text-xs font-medium text-[var(--ink-secondary)]">
            Filter range:
          </label>
          <div className="flex flex-1 items-center gap-2">
            <input
              id="slide-range-input"
              type="text"
              value={rangeInput}
              onChange={(e) => {
                setRangeInput(e.target.value);
                if (rangeError) setRangeError(null);
              }}
              placeholder={`e.g. 1-3, ${deck.metadata.slideCount}`}
              className="font-mono-tabular min-h-9 w-full max-w-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-1.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            />
            <button
              type="submit"
              className="min-h-9 shrink-0 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              Apply
            </button>
          </div>
          {rangeError && (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {rangeError}
            </p>
          )}
        </form>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {deck.slideOrder.map((slideIndex, orderPos) => {
          const isSelected = deck.selectedSlides.has(slideIndex);
          const thumb = deck.thumbnails[slideIndex];
          const hasNote = Boolean(deck.metadata.notes[slideIndex]?.trim());

          return (
            <article
              key={slideIndex}
              className={`group relative flex flex-col overflow-hidden rounded-xl border transition-all ${
                isSelected
                  ? 'border-[var(--accent-primary)] bg-[var(--surface-card)] ring-1 ring-[var(--accent-primary)]/25'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-card)] opacity-60 hover:opacity-90'
              } slide-paper-shadow`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleSlide(slideIndex)}
                    aria-pressed={isSelected}
                    aria-label={`${isSelected ? 'Deselect' : 'Select'} slide ${slideIndex + 1}`}
                    className={`flex h-6 w-6 items-center justify-center rounded border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                        : 'border-[var(--border-strong)] bg-[var(--surface-card)] text-transparent hover:border-[var(--accent-primary)]'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />
                  </button>
                  <span className="font-mono-tabular text-xs font-semibold text-[var(--ink-primary)]">
                    #{slideIndex + 1}
                  </span>
                  {orderPos !== slideIndex && (
                    <span className="font-mono-tabular rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                      pos {orderPos + 1}
                    </span>
                  )}
                  {hasNote && (
                    <button
                      type="button"
                      onClick={() => onOpenLightbox(orderPos)}
                      title="Has speaker notes — click to view"
                      className="inline-flex items-center gap-1 rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                    >
                      <StickyNote className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
                      Notes
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={orderPos === 0}
                    onClick={() => onMoveSlide(orderPos, -1)}
                    aria-label={`Move slide ${slideIndex + 1} earlier`}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={orderPos === deck.slideOrder.length - 1}
                    onClick={() => onMoveSlide(orderPos, 1)}
                    aria-label={`Move slide ${slideIndex + 1} later`}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLightbox(orderPos)}
                    aria-label={`Inspect slide ${slideIndex + 1} full screen`}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                  >
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onToggleSlide(slideIndex)}
                className="relative w-full overflow-hidden bg-white text-left cursor-pointer"
                style={{ aspectRatio: `${deck.metadata.aspectRatio}` }}
                title={`Click to ${isSelected ? 'deselect' : 'select'} slide ${slideIndex + 1}`}
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt={`Slide ${slideIndex + 1} preview`}
                    className="h-full w-full object-contain"
                    loading="lazy"
                  />
                ) : (
                  <div className="skeleton-shimmer flex h-full w-full items-center justify-center">
                    <span className="font-mono-tabular text-xs font-medium text-[var(--ink-muted)]">
                      Rendering slide {slideIndex + 1}...
                    </span>
                  </div>
                )}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
