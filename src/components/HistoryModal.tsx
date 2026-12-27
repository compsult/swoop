import { Trash2, Trophy, X } from 'lucide-react';
import { PlayerAvatar } from './PlayerAvatar';
import type { CompletedGame } from '../types';

interface HistoryModalProps {
  history: CompletedGame[];
  onClearHistory: () => void;
  onClose: () => void;
}

export function HistoryModal({ history, onClearHistory, onClose }: HistoryModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-3 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[82vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Past Games</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Saved locally in this browser
            </p>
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

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {history.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No completed games yet. Finish a game to see it recorded here.
            </div>
          ) : (
            history.map((game) => {
              const dateLabel = new Date(game.finishedAt).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              });
              return (
                <div
                  key={game.id}
                  className="rounded-xl border border-slate-200 bg-stone-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="mb-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>{dateLabel}</span>
                    <span>
                      {game.roundCount} {game.roundCount === 1 ? 'round' : 'rounds'}
                      {game.targetScore ? ` · Goal ${game.targetScore}` : ' · Unlimited'}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {game.standings.map((s) => (
                      <div key={s.playerId} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums w-5 text-xs font-semibold text-slate-400">
                            {s.rank === 1 ? (
                              <Trophy className="h-3.5 w-3.5 text-amber-500" />
                            ) : (
                              `${s.rank}.`
                            )}
                          </span>
                          <PlayerAvatar name={s.name} color={s.color} size="xs" />
                          <span
                            className={
                              s.rank === 1
                                ? 'font-semibold text-slate-900 dark:text-white'
                                : 'text-slate-700 dark:text-slate-300'
                            }
                          >
                            {s.name}
                          </span>
                        </div>
                        <span className="tabular-nums font-bold text-slate-900 dark:text-slate-100">
                          {s.total}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {history.length > 0 && (
          <div className="border-t border-slate-200 px-4 py-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onClearHistory}
              className="flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Past Games
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
