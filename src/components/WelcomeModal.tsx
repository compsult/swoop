import { useEffect } from 'react';
import { Sparkles, UserPlus, X } from 'lucide-react';

interface WelcomeModalProps {
  onStartAdding: () => void;
  onClose: () => void;
}

export function WelcomeModal({ onStartAdding, onClose }: WelcomeModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:items-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-modal-title"
    >
      <div
        className="animate-sheet-up max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-slate-200 sm:max-w-md sm:p-5 dark:bg-slate-900 dark:ring-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-teal-600 text-white shadow-sm">
            <UserPlus className="h-5 w-5" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close welcome message"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3.5">
          <div className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Quick Start
          </div>
          <h2
            id="welcome-modal-title"
            className="mt-2 text-xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Add players to start a game
          </h2>
          <p className="mt-1.5 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            Welcome to Swoop Scorekeeper! Before you can begin, add at least{' '}
            <span className="font-semibold text-slate-900 dark:text-white">2 players</span> using
            the box at the top of the screen.
          </p>
        </div>

        <ol className="mt-4 space-y-3 rounded-xl border border-stone-200/80 bg-stone-50/80 p-4 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <li className="flex items-start gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white dark:bg-indigo-500">
              1
            </span>
            <span>
              Type each player&apos;s name and tap <strong className="text-slate-900 dark:text-white">Add</strong>.
              They&apos;ll be saved automatically for future game nights.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white dark:bg-emerald-500">
              2
            </span>
            <span>
              Choose your target score and tap{' '}
              <strong className="text-slate-900 dark:text-white">Start Game</strong>.
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onStartAdding}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.99] dark:bg-indigo-500 dark:hover:bg-indigo-400"
        >
          <UserPlus className="h-5 w-5" />
          Add Players Now
        </button>
      </div>
    </div>
  );
}
