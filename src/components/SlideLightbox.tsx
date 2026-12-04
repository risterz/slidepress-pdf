import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Loader2, StickyNote, X } from 'lucide-react';
import type { DeckItem } from '../types';

interface SlideLightboxProps {
  deck: DeckItem;
  orderPosition: number;
  onChangePosition: (nextPosition: number) => void;
  onToggleSlide: (slideIndex: number) => void;
  onClose: () => void;
  renderHighRes: (deckId: string, slideIndex: number, signal: AbortSignal) => Promise<string>;
}

export function SlideLightbox({
  deck,
  orderPosition,
  onChangePosition,
  onToggleSlide,
  onClose,
  renderHighRes,
}: SlideLightboxProps) {
  const slideIndex = deck.slideOrder[orderPosition];
  const isSelected = deck.selectedSlides.has(slideIndex);
  const note = deck.metadata.notes[slideIndex]?.trim() ?? '';
  const fallbackThumb = deck.thumbnails[slideIndex];

  const [highResSrc, setHighResSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setHighResSrc(null);
    setLoading(true);

    renderHighRes(deck.id, slideIndex, controller.signal)
      .then((src) => {
        if (!controller.signal.aborted) {
          setHighResSrc(src);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [deck.id, slideIndex, renderHighRes]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && orderPosition > 0) {
        onChangePosition(orderPosition - 1);
      } else if (e.key === 'ArrowRight' && orderPosition < deck.slideOrder.length - 1) {
        onChangePosition(orderPosition + 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [orderPosition, deck.slideOrder.length, onChangePosition, onClose]);

  const previewSrc = highResSrc ?? fallbackThumb;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Slide ${slideIndex + 1} preview`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs sm:p-6"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-card)] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="font-mono-tabular rounded-md bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)]">
              Slide {slideIndex + 1} / {deck.metadata.slideCount}
            </span>
            <button
              type="button"
              onClick={() => onToggleSlide(slideIndex)}
              aria-pressed={isSelected}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]'
              }`}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {isSelected ? 'Included in PDF' : 'Excluded'}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={orderPosition <= 0}
              onClick={() => onChangePosition(orderPosition - 1)}
              aria-label="Previous slide"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={orderPosition >= deck.slideOrder.length - 1}
              onClick={() => onChangePosition(orderPosition + 1)}
              aria-label="Next slide"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] disabled:opacity-35 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close slide preview"
              className="ml-1 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-[var(--surface-canvas)] p-4 sm:p-6">
          <div
            className="relative mx-auto w-full max-w-4xl overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-white slide-paper-shadow"
            style={{ aspectRatio: `${deck.metadata.aspectRatio}` }}
          >
            {previewSrc ? (
              <img
                src={previewSrc}
                alt={`Slide ${slideIndex + 1} high resolution preview`}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm text-[var(--ink-muted)]">
                Rendering slide...
              </div>
            )}

            {loading && (
              <div className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-md bg-black/70 px-2.5 py-1 text-xs font-medium text-white">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Sharpening preview...
              </div>
            )}
          </div>

          <div className="mx-auto mt-4 max-w-4xl rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              <StickyNote className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              Speaker Notes
            </div>
            {note ? (
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink-primary)]">
                {note}
              </p>
            ) : (
              <p className="mt-2 text-sm italic text-[var(--ink-muted)]">
                No speaker notes on this slide.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
