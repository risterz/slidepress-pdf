import { Moon, ShieldCheck, Sun } from 'lucide-react';

interface HeaderProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  hasDecks: boolean;
  onResetWorkspace: () => void;
}

export function Header({ theme, onToggleTheme, hasDecks, onResetWorkspace }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={hasDecks ? onResetWorkspace : undefined}
          className={`flex items-center gap-3 text-left ${hasDecks ? 'cursor-pointer' : 'cursor-default'}`}
          title={hasDecks ? 'Return to start screen' : 'SlidePress PDF'}
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-white shadow-xs"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.1">
              <rect x="3" y="4.5" width="18" height="12" rx="2" />
              <path d="M8 20h8" strokeLinecap="round" />
              <path d="M12 16.5V20" strokeLinecap="round" />
            </svg>
          </span>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-lg">
                SlidePress
              </span>
              <span className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                PDF
              </span>
            </div>
            <p className="hidden text-xs text-[var(--ink-muted)] sm:block">
              Browser-side PPTX to PDF print studio
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="hidden items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] md:flex">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--success-ink)]" aria-hidden="true" />
            <span>Runs 100% locally in your browser</span>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-[var(--ink-secondary)]" aria-hidden="true" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
