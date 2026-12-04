import { useEffect } from 'react';
import { CheckCircle2, Download, ExternalLink, Loader2, X } from 'lucide-react';
import type { ConversionProgress, ConversionResult } from '../types';
import { formatBytes } from '../lib/pptxMeta';

interface ConversionModalProps {
  progress: ConversionProgress | null;
  result: ConversionResult | null;
  onCancel: () => void;
  onDownload: () => void;
  onClose: () => void;
}

export function ConversionModal({
  progress,
  result,
  onCancel,
  onDownload,
  onClose,
}: ConversionModalProps) {
  const isOpen = Boolean(progress || result);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && result && !progress) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, result, progress, onClose]);

  if (!isOpen) return null;

  const pct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.current / progress.total) * 100))
      : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={progress ? 'Converting presentation' : 'PDF conversion complete'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-card)] p-6 shadow-2xl">
        {progress ? (
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-[var(--ink-primary)]">
                  {progress.phase === 'packaging'
                    ? 'Compiling PDF document...'
                    : 'Rendering high-DPI slides...'}
                </h3>
                <p className="truncate text-xs text-[var(--ink-muted)]">{progress.deckName}</p>
              </div>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-[var(--ink-secondary)]">
                  {progress.phase === 'packaging'
                    ? 'Writing final pages'
                    : `Slide ${progress.current} of ${progress.total}`}
                </span>
                <span className="font-mono-tabular font-semibold text-[var(--ink-primary)]">
                  {pct}%
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-200"
                  style={{ width: `${Math.max(4, pct)}%` }}
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onCancel}
                className="min-h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : result ? (
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--success-soft)] text-[var(--success-ink)]">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[var(--ink-primary)]">
                    {result.kind === 'zip' ? 'Batch ZIP Ready' : 'PDF Ready to Download'}
                  </h3>
                  <p className="font-mono-tabular mt-0.5 text-xs text-[var(--ink-muted)]">
                    Converted locally in {(result.elapsedMs / 1000).toFixed(2)}s
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-3.5">
              <div className="truncate text-sm font-bold text-[var(--ink-primary)]">
                {result.filename}
              </div>
              <div className="font-mono-tabular mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-secondary)]">
                <span>
                  {result.pageCount} {result.pageCount === 1 ? 'page' : 'pages'}
                </span>
                <span>{formatBytes(result.byteSize)}</span>
                <span>{result.kind.toUpperCase()}</span>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={onDownload}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download {result.kind === 'zip' ? 'ZIP' : 'PDF'}
              </button>

              {result.kind === 'pdf' && (
                <a
                  href={result.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 py-2.5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Preview PDF
                </a>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
