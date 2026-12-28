import { useEffect, useState } from 'react';
import { RotateCcw, Sparkles, X } from 'lucide-react';
import { SWOOP_CARDS } from '../lib/scoring';
import { SWOOP_SCORE_ITEMS } from '../lib/swoopOptions';
import { QuickpickSelector } from '../quickpick';
import { PlayerAvatar } from './PlayerAvatar';
import type { GamePlayer } from '../types';

interface EditScoreModalProps {
  player: GamePlayer;
  roundNumber: number;
  initialScore: number;
  initialWentOut: boolean;
  onSave: (score: number, wentOut: boolean) => void;
  onClose: () => void;
}

export function EditScoreModal({
  player,
  roundNumber,
  initialScore,
  initialWentOut,
  onSave,
  onClose,
}: EditScoreModalProps) {
  const [rawValue, setRawValue] = useState(String(initialScore));
  const [wentOut, setWentOut] = useState(initialWentOut);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const numericScore = Math.max(0, parseInt(rawValue || '0', 10) || 0);

  const handleAddCard = (pts: number) => {
    setWentOut(false);
    setRawValue(String(Math.min(9999, numericScore + pts)));
  };

  const handleToggleWentOut = () => {
    if (!wentOut) {
      setWentOut(true);
      setRawValue('0');
    } else {
      setWentOut(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(wentOut ? 0 : numericScore, wentOut);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-3 backdrop-blur-xs sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit Round ${roundNumber} for ${player.name}`}
      onClick={onClose}
    >
      <div
        className="animate-sheet-up max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-slate-200 sm:p-5 dark:bg-slate-900 dark:ring-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <PlayerAvatar name={player.name} color={player.color} size="sm" />
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Edit Round {roundNumber}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">{player.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <QuickpickSelector
                className="swoop-qp"
                items={SWOOP_SCORE_ITEMS}
                selectedValue={rawValue || null}
                onTimeChange={(selected) => {
                  const val =
                    typeof selected === 'string' ? selected : selected?.value ?? null;
                  if (val === null || val === '') {
                    setRawValue('0');
                    setWentOut(false);
                  } else {
                    setRawValue(val);
                    if (val !== '0') setWentOut(false);
                  }
                }}
                placeholder="Type to filter or pick score"
                columns={5}
                width="100%"
                popupWidth="288px"
                filterMode="prefix-first"
                allowCustomNumeric
                fixedPopup
                inputMode="numeric"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setRawValue('0');
                setWentOut(false);
              }}
              aria-label="Reset score to 0"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleWentOut}
            className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-3 text-base font-medium transition ${
              wentOut
                ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-500/60 dark:bg-emerald-950/60 dark:text-emerald-200'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Sparkles className="h-5 w-5" />
            {wentOut ? 'Went out this round (0 ★)' : 'Mark as went out (0 ★)'}
          </button>

          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-500 dark:text-slate-400">
              Or add Swoop cards
            </p>
            <div className="grid grid-cols-3 gap-2">
              {SWOOP_CARDS.map((card) => {
                const toneClass =
                  card.value === 5
                    ? 'border-sky-200 bg-sky-50/80 text-sky-700 hover:border-sky-400 dark:border-sky-800/70 dark:bg-sky-950/40 dark:text-sky-300'
                    : card.value === 10
                      ? 'border-violet-200 bg-violet-50/80 text-violet-700 hover:border-violet-400 dark:border-violet-800/70 dark:bg-violet-950/40 dark:text-violet-300'
                      : 'border-amber-300 bg-amber-50/90 text-amber-700 hover:border-amber-400 dark:border-amber-700/70 dark:bg-amber-950/45 dark:text-amber-300';
                return (
                  <button
                    key={card.value}
                    type="button"
                    onClick={() => handleAddCard(card.value)}
                    className={`flex flex-col items-center rounded-xl border py-2.5 transition active:scale-95 ${toneClass}`}
                  >
                    <span className="tabular-nums text-lg font-bold">{card.label}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {card.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-200 py-3 text-base font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-teal-700 py-3 text-base font-semibold text-white shadow-sm hover:bg-teal-800 active:scale-[0.99] dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              Save Change
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
