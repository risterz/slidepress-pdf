import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import type {
  BatchMode,
  ConversionProgress,
  ConversionResult,
  DeckItem,
  ExportSettings,
  RenderedFrame,
} from './types';
import { inspectPptx } from './lib/pptxMeta';
import { SlideRenderSession } from './lib/slideRenderer';
import { buildBatchZip, buildMergedPdf, buildPdfFromFrames } from './lib/pdfBuilder';
import { Header } from './components/Header';
import { DropzoneLanding } from './components/DropzoneLanding';
import { DeckQueueBar } from './components/DeckQueueBar';
import { SlideGrid } from './components/SlideGrid';
import { SlideLightbox } from './components/SlideLightbox';
import { ExportPanel } from './components/ExportPanel';
import { ConversionModal } from './components/ConversionModal';

const DEFAULT_SETTINGS: ExportSettings = {
  filename: 'presentation.pdf',
  pageSize: 'slide',
  orientation: 'auto',
  slidesPerPage: 1,
  quality: 'balanced',
  includeSlideNumbers: false,
  includeSpeakerNotes: false,
  includeMargins: false,
};

function defaultPdfName(pptxName: string): string {
  const stem = pptxName.replace(/\.pptx?$/i, '').trim() || 'presentation';
  return `${stem}.pdf`;
}

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('slidepress-theme');
  if (stored === 'dark' || stored === 'light') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function triggerDownload(url: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [decks, setDecks] = useState<DeckItem[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [settings, setSettings] = useState<ExportSettings>(DEFAULT_SETTINGS);
  const [batchMode, setBatchMode] = useState<BatchMode>('merged');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [isIngesting, setIsIngesting] = useState(false);
  const [lightboxPos, setLightboxPos] = useState<number | null>(null);
  const [progress, setProgress] = useState<ConversionProgress | null>(null);
  const [result, setResult] = useState<ConversionResult | null>(null);

  const sessionsRef = useRef<Map<string, SlideRenderSession>>(new Map());
  const thumbAbortRef = useRef<Map<string, AbortController>>(new Map());
  const convertAbortRef = useRef<AbortController | null>(null);
  const lastResultUrlRef = useRef<string | null>(null);
  const workspaceGenRef = useRef(0);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem('slidepress-theme', theme);
  }, [theme]);

  // Clean up all sessions and Blob URLs on unmount
  useEffect(() => {
    const sessions = sessionsRef.current;
    const thumbAborts = thumbAbortRef.current;
    return () => {
      convertAbortRef.current?.abort();
      for (const ctrl of thumbAborts.values()) ctrl.abort();
      thumbAborts.clear();
      for (const session of sessions.values()) session.dispose();
      sessions.clear();
      if (lastResultUrlRef.current) {
        URL.revokeObjectURL(lastResultUrlRef.current);
      }
    };
  }, []);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) ?? decks[0] ?? null,
    [decks, activeDeckId],
  );

  // Sync default output filename whenever active deck changes
  useEffect(() => {
    if (activeDeck) {
      setSettings((prev) => ({
        ...prev,
        filename: defaultPdfName(activeDeck.metadata.fileName),
      }));
    }
  }, [activeDeck?.id, activeDeck?.metadata.fileName]);

  const disposeDeckResources = useCallback((deckId: string) => {
    thumbAbortRef.current.get(deckId)?.abort();
    thumbAbortRef.current.delete(deckId);
    sessionsRef.current.get(deckId)?.dispose();
    sessionsRef.current.delete(deckId);
  }, []);

  const startThumbnailStream = useCallback(
    (deckId: string, session: SlideRenderSession, slideCount: number) => {
      const controller = new AbortController();
      thumbAbortRef.current.set(deckId, controller);

      (async () => {
        for (let i = 0; i < slideCount; i++) {
          if (controller.signal.aborted) return;
          try {
            const dataUrl = await session.renderThumbnail(i, 480, controller.signal);
            if (controller.signal.aborted) return;
            setDecks((prev) =>
              prev.map((deck) =>
                deck.id === deckId
                  ? { ...deck, thumbnails: { ...deck.thumbnails, [i]: dataUrl } }
                  : deck,
              ),
            );
          } catch (err) {
            if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
              return;
            }
            // Leave individual failed thumbnail blank without breaking the rest
          }
        }
      })();
    },
    [],
  );

  const ingestFiles = useCallback(
    async (files: File[]) => {
      const gen = workspaceGenRef.current;
      setIsIngesting(true);
      setErrorMessage(null);
      const errors: string[] = [];
      let firstAddedId: string | null = null;

      try {
        for (const file of files) {
          if (workspaceGenRef.current !== gen) return;
          try {
            const buffer = await file.arrayBuffer();
            const metadata = await inspectPptx(buffer, file.name);
            const session = await SlideRenderSession.create(buffer, metadata);

            if (workspaceGenRef.current !== gen) {
              session.dispose();
              return;
            }

            const id =
              typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? crypto.randomUUID()
                : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

            sessionsRef.current.set(id, session);

            const slideOrder = Array.from({ length: metadata.slideCount }, (_, idx) => idx);
            const newDeck: DeckItem = {
              id,
              file,
              buffer,
              metadata,
              slideOrder,
              selectedSlides: new Set(slideOrder),
              thumbnails: {},
              status: 'ready',
            };

            if (!firstAddedId) firstAddedId = id;
            setDecks((prev) => [...prev, newDeck]);
            startThumbnailStream(id, session, metadata.slideCount);
          } catch (err) {
            const msg = err instanceof Error ? err.message : `Could not open "${file.name}".`;
            errors.push(msg);
          }
        }

        if (workspaceGenRef.current !== gen) return;
        if (firstAddedId) {
          setActiveDeckId(firstAddedId);
        }
        if (errors.length > 0) {
          setErrorMessage(errors.join(' '));
        }
      } finally {
        if (workspaceGenRef.current === gen) {
          setIsIngesting(false);
        }
      }
    },
    [startThumbnailStream],
  );

  const handleLoadSample = useCallback(async () => {
    setIsLoadingSample(true);
    setErrorMessage(null);
    try {
      const response = await fetch('/sample-deck.pptx');
      if (!response.ok) {
        throw new Error(`Could not load sample presentation (HTTP ${response.status}).`);
      }
      const blob = await response.blob();
      const sampleFile = new File([blob], 'Q4-Product-Launch-Sample.pptx', {
        type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      });
      await ingestFiles([sampleFile]);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load sample deck.');
    } finally {
      setIsLoadingSample(false);
    }
  }, [ingestFiles]);

  const handleRemoveDeck = useCallback(
    (deckId: string) => {
      disposeDeckResources(deckId);
      setLightboxPos(null);
      setDecks((prev) => {
        const next = prev.filter((d) => d.id !== deckId);
        if (activeDeckId === deckId) {
          setActiveDeckId(next[0]?.id ?? null);
        }
        return next;
      });
    },
    [activeDeckId, disposeDeckResources],
  );

  const handleClearAll = useCallback(() => {
    workspaceGenRef.current += 1;
    convertAbortRef.current?.abort();
    for (const deck of decks) {
      disposeDeckResources(deck.id);
    }
    setDecks([]);
    setActiveDeckId(null);
    setLightboxPos(null);
    setProgress(null);
    setResult(null);
    setIsIngesting(false);
    setErrorMessage(null);
  }, [decks, disposeDeckResources]);

  const updateActiveDeck = useCallback(
    (updater: (deck: DeckItem) => DeckItem) => {
      if (!activeDeck) return;
      const targetId = activeDeck.id;
      setDecks((prev) => prev.map((d) => (d.id === targetId ? updater(d) : d)));
    },
    [activeDeck],
  );

  const handleToggleSlide = useCallback(
    (slideIndex: number) => {
      updateActiveDeck((deck) => {
        const nextSet = new Set(deck.selectedSlides);
        if (nextSet.has(slideIndex)) {
          nextSet.delete(slideIndex);
        } else {
          nextSet.add(slideIndex);
        }
        return { ...deck, selectedSlides: nextSet };
      });
    },
    [updateActiveDeck],
  );

  const handleSelectAll = useCallback(() => {
    updateActiveDeck((deck) => ({
      ...deck,
      selectedSlides: new Set(deck.slideOrder),
    }));
  }, [updateActiveDeck]);

  const handleClearSelection = useCallback(() => {
    updateActiveDeck((deck) => ({
      ...deck,
      selectedSlides: new Set<number>(),
    }));
  }, [updateActiveDeck]);

  const handleApplyRange = useCallback(
    (indices: number[]) => {
      updateActiveDeck((deck) => ({
        ...deck,
        selectedSlides: new Set(indices),
      }));
    },
    [updateActiveDeck],
  );

  const handleMoveSlide = useCallback(
    (orderPos: number, direction: -1 | 1) => {
      updateActiveDeck((deck) => {
        const target = orderPos + direction;
        if (target < 0 || target >= deck.slideOrder.length) return deck;
        const nextOrder = [...deck.slideOrder];
        const tmp = nextOrder[orderPos];
        nextOrder[orderPos] = nextOrder[target];
        nextOrder[target] = tmp;
        return { ...deck, slideOrder: nextOrder };
      });
    },
    [updateActiveDeck],
  );

  const handleResetOrder = useCallback(() => {
    updateActiveDeck((deck) => ({
      ...deck,
      slideOrder: Array.from({ length: deck.metadata.slideCount }, (_, idx) => idx),
    }));
  }, [updateActiveDeck]);

  const renderHighRes = useCallback(
    async (deckId: string, slideIndex: number, signal: AbortSignal): Promise<string> => {
      const session = sessionsRef.current.get(deckId);
      if (!session) throw new Error('Render session unavailable');
      return session.renderThumbnail(slideIndex, 1440, signal);
    },
    [],
  );

  const publishResult = useCallback(
    (
      bytes: Uint8Array,
      filename: string,
      pageCount: number,
      startedAt: number,
      kind: 'pdf' | 'zip',
    ) => {
      if (lastResultUrlRef.current) {
        URL.revokeObjectURL(lastResultUrlRef.current);
      }
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const mime = kind === 'zip' ? 'application/zip' : 'application/pdf';
      const blob = new Blob([copy.buffer], { type: mime });
      const url = URL.createObjectURL(blob);
      lastResultUrlRef.current = url;

      setResult({
        blob,
        url,
        filename,
        pageCount,
        byteSize: blob.size,
        elapsedMs: Math.max(1, performance.now() - startedAt),
        kind,
      });
    },
    [],
  );

  const runConversion = useCallback(
    async (targetDecks: DeckItem[], mode: 'single' | BatchMode) => {
      const orderedTasks = targetDecks
        .map((deck) => ({
          deck,
          indices: deck.slideOrder.filter((idx) => deck.selectedSlides.has(idx)),
        }))
        .filter((item) => item.indices.length > 0);

      const totalSlides = orderedTasks.reduce((sum, t) => sum + t.indices.length, 0);
      if (totalSlides === 0) {
        setErrorMessage('Select at least one slide to export.');
        return;
      }

      const controller = new AbortController();
      convertAbortRef.current = controller;
      const startedAt = performance.now();
      setErrorMessage(null);
      setResult(null);

      try {
        let completedSlides = 0;
        const renderedDecks: Array<{
          deck: DeckItem;
          frames: RenderedFrame[];
        }> = [];

        for (const task of orderedTasks) {
          const session = sessionsRef.current.get(task.deck.id);
          if (!session) {
            throw new Error(`Render session missing for "${task.deck.metadata.fileName}".`);
          }
          const frames: RenderedFrame[] = [];
          for (const slideIdx of task.indices) {
            if (controller.signal.aborted) {
              throw new DOMException('Export cancelled', 'AbortError');
            }
            setProgress({
              phase: 'rendering',
              current: completedSlides + 1,
              total: totalSlides,
              deckName: task.deck.metadata.fileName,
            });
            const frame = await session.renderExportFrame(
              slideIdx,
              settings.quality,
              controller.signal,
            );
            frames.push(frame);
            completedSlides += 1;
          }
          renderedDecks.push({ deck: task.deck, frames });
        }

        if (controller.signal.aborted) {
          throw new DOMException('Export cancelled', 'AbortError');
        }

        setProgress({
          phase: 'packaging',
          current: totalSlides,
          total: totalSlides,
          deckName:
            mode === 'single'
              ? orderedTasks[0].deck.metadata.fileName
              : `${orderedTasks.length} presentations`,
        });

        if (mode === 'single') {
          const only = renderedDecks[0];
          const outName = settings.filename.trim()
            ? settings.filename.trim()
            : defaultPdfName(only.deck.metadata.fileName);
          const { bytes, pageCount } = await buildPdfFromFrames(
            only.frames,
            only.deck.metadata,
            { ...settings, filename: outName },
          );
          if (controller.signal.aborted) {
            throw new DOMException('Export cancelled', 'AbortError');
          }
          setProgress(null);
          publishResult(bytes, outName, pageCount, startedAt, 'pdf');
        } else if (mode === 'merged') {
          const outName = 'SlidePress-Merged-Decks.pdf';
          const { bytes, pageCount } = await buildMergedPdf(
            renderedDecks.map((d) => ({ frames: d.frames, metadata: d.deck.metadata })),
            { ...settings, filename: outName },
          );
          if (controller.signal.aborted) {
            throw new DOMException('Export cancelled', 'AbortError');
          }
          setProgress(null);
          publishResult(bytes, outName, pageCount, startedAt, 'pdf');
        } else {
          const entries: Array<{ filename: string; bytes: Uint8Array }> = [];
          let totalPages = 0;
          for (const item of renderedDecks) {
            if (controller.signal.aborted) {
              throw new DOMException('Export cancelled', 'AbortError');
            }
            const pdfName = defaultPdfName(item.deck.metadata.fileName);
            const built = await buildPdfFromFrames(item.frames, item.deck.metadata, {
              ...settings,
              filename: pdfName,
            });
            entries.push({ filename: pdfName, bytes: built.bytes });
            totalPages += built.pageCount;
          }
          if (controller.signal.aborted) {
            throw new DOMException('Export cancelled', 'AbortError');
          }
          const zipBytes = await buildBatchZip(entries);
          if (controller.signal.aborted) {
            throw new DOMException('Export cancelled', 'AbortError');
          }
          setProgress(null);
          publishResult(zipBytes, 'SlidePress-Batch-PDFs.zip', totalPages, startedAt, 'zip');
        }
      } catch (err) {
        setProgress(null);
        if (!(err instanceof Error && err.name === 'AbortError')) {
          setErrorMessage(
            err instanceof Error ? err.message : 'An unexpected error occurred during conversion.',
          );
        }
      } finally {
        convertAbortRef.current = null;
      }
    },
    [publishResult, settings],
  );

  const totalSelectedAcrossDecks = useMemo(
    () => decks.reduce((sum, d) => sum + d.selectedSlides.size, 0),
    [decks],
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        hasDecks={decks.length > 0}
        onResetWorkspace={handleClearAll}
      />

      {decks.length === 0 || !activeDeck ? (
        <div className="flex-1">
          <DropzoneLanding
            onFilesSelected={ingestFiles}
            onLoadSample={handleLoadSample}
            isLoadingSample={isLoadingSample}
            isIngesting={isIngesting}
            errorMessage={errorMessage}
            onDismissError={() => setErrorMessage(null)}
          />
        </div>
      ) : (
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {errorMessage && (
            <div
              role="alert"
              className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="shrink-0 rounded px-2 py-0.5 text-xs font-semibold hover:bg-red-100 dark:hover:bg-red-900/50 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          <DeckQueueBar
            decks={decks}
            activeDeckId={activeDeck.id}
            onSelectDeck={(id) => {
              setLightboxPos(null);
              setActiveDeckId(id);
            }}
            onRemoveDeck={handleRemoveDeck}
            onAddFiles={ingestFiles}
            onClearAll={handleClearAll}
            disabled={Boolean(progress)}
          />

          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <SlideGrid
              key={activeDeck.id}
              deck={activeDeck}
              onToggleSlide={handleToggleSlide}
              onSelectAll={handleSelectAll}
              onClearSelection={handleClearSelection}
              onApplyRange={handleApplyRange}
              onMoveSlide={handleMoveSlide}
              onResetOrder={handleResetOrder}
              onOpenLightbox={(pos) => setLightboxPos(pos)}
            />

            <ExportPanel
              settings={settings}
              onChange={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
              activeMetadata={activeDeck.metadata}
              selectedCount={activeDeck.selectedSlides.size}
              deckCount={decks.length}
              totalSelectedAcrossDecks={totalSelectedAcrossDecks}
              batchMode={batchMode}
              onBatchModeChange={setBatchMode}
              onConvertCurrent={() => runConversion([activeDeck], 'single')}
              onConvertAll={() => runConversion(decks, batchMode)}
              isConverting={Boolean(progress)}
            />
          </div>
        </main>
      )}

      <footer className="mt-auto border-t border-[var(--border-hairline)] py-5">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-[var(--ink-muted)] sm:flex-row sm:px-6">
          <span>SlidePress PDF · Client-side OOXML & Canvas PDF Studio</span>
          <span>Zero server uploads · Powered by PptxViewJS, Chart.js & pdf-lib</span>
        </div>
      </footer>

      {activeDeck && lightboxPos !== null && (
        <SlideLightbox
          deck={activeDeck}
          orderPosition={lightboxPos}
          onChangePosition={setLightboxPos}
          onToggleSlide={handleToggleSlide}
          onClose={() => setLightboxPos(null)}
          renderHighRes={renderHighRes}
        />
      )}

      <ConversionModal
        progress={progress}
        result={result}
        onCancel={() => convertAbortRef.current?.abort()}
        onDownload={() => {
          if (result) triggerDownload(result.url, result.filename);
        }}
        onClose={() => setResult(null)}
      />
    </div>
  );
}

export default App;
