import { useRef } from 'react';
import { FileText, Plus, Trash2, X } from 'lucide-react';
import type { DeckItem } from '../types';
import { formatBytes } from '../lib/pptxMeta';

interface DeckQueueBarProps {
  decks: DeckItem[];
  activeDeckId: string | null;
  onSelectDeck: (id: string) => void;
  onRemoveDeck: (id: string) => void;
  onAddFiles: (files: File[]) => void;
  onClearAll: () => void;
  disabled?: boolean;
}

export function DeckQueueBar({
  decks,
  activeDeckId,
  onSelectDeck,
  onRemoveDeck,
  onAddFiles,
  onClearAll,
  disabled = false,
}: DeckQueueBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="studio-card rounded-xl p-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {decks.map((deck) => {
            const isActive = deck.id === activeDeckId;
            return (
              <div
                key={deck.id}
                className={`group flex w-full min-w-0 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors sm:w-auto sm:max-w-full ${
                  isActive
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectDeck(deck.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                >
                  <FileText
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--ink-muted)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate font-semibold sm:max-w-[200px]">
                    {deck.metadata.fileName}
                  </span>
                  <span className="font-mono-tabular shrink-0 rounded bg-[var(--surface-card)] px-1.5 py-0.5 text-[11px] text-[var(--ink-muted)]">
                    {deck.selectedSlides.size}/{deck.metadata.slideCount} · {formatBytes(deck.metadata.fileSize)}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onRemoveDeck(deck.id)}
                  aria-label={`Remove ${deck.metadata.fileName}`}
                  className="shrink-0 rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-card)] hover:text-[var(--ink-primary)] disabled:opacity-40 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2">
          <input
            ref={inputRef}
            type="file"
            accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
            multiple
            onChange={(e) => {
              if (e.target.files?.length) {
                onAddFiles(Array.from(e.target.files));
              }
              e.target.value = '';
            }}
            className="sr-only"
            aria-label="Add more PowerPoint files"
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            Add .pptx
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={onClearAll}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)] disabled:opacity-50 cursor-pointer"
            title="Clear all presentations"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>
      </div>
    </div>
  );
}
