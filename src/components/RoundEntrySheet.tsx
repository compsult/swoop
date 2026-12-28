import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Grid2X2,
  Layers,
  RotateCcw,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import { calculatePlayerTotal, hexToRgba, SWOOP_CARDS } from '../lib/scoring';
import { SWOOP_SCORE_ITEMS } from '../lib/swoopOptions';
import { QuickpickSelector } from '../quickpick';
import { PlayerAvatar } from './PlayerAvatar';
import type { ActiveGame } from '../types';

interface RoundEntrySheetProps {
  game: ActiveGame;
  isDark: boolean;
  onSaveRound: (scores: Record<string, number>, wentOutIds: string[]) => void;
  onClose: () => void;
}

const CARD_TONE_CLASSES: Record<number, { box: string; value: string }> = {
  5: {
    box: 'border-sky-200 bg-sky-50/80 hover:border-sky-400 hover:bg-sky-100/70 dark:border-sky-800/70 dark:bg-sky-950/40 dark:hover:border-sky-500',
    value: 'text-sky-700 dark:text-sky-300',
  },
  10: {
    box: 'border-violet-200 bg-violet-50/80 hover:border-violet-400 hover:bg-violet-100/70 dark:border-violet-800/70 dark:bg-violet-950/40 dark:hover:border-violet-500',
    value: 'text-violet-700 dark:text-violet-300',
  },
  50: {
    box: 'border-amber-300 bg-amber-50/90 hover:border-amber-400 hover:bg-amber-100/80 dark:border-amber-700/70 dark:bg-amber-950/45 dark:hover:border-amber-500',
    value: 'text-amber-700 dark:text-amber-300',
  },
};

type InputMode = 'quickpick' | 'cards';

export function RoundEntrySheet({ game, isDark, onSaveRound, onClose }: RoundEntrySheetProps) {
  const orderedPlayers = useMemo(
    () => [...game.players].sort((a, b) => a.seatIndex - b.seatIndex),
    [game.players]
  );

  const baseTotals = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of orderedPlayers) {
      map[p.id] = calculatePlayerTotal(game, p.id);
    }
    return map;
  }, [game, orderedPlayers]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const roundNumber = game.rounds.length + 1;

  // String representation for each player so empty ("") is distinct from "0"
  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const p of orderedPlayers) init[p.id] = '';
    return init;
  });

  // Track tapped cards per player when using the Swoop Cards helper
  const [cardTaps, setCardTaps] = useState<Record<string, number[]>>(() => {
    const init: Record<string, number[]> = {};
    for (const p of orderedPlayers) init[p.id] = [];
    return init;
  });

  const [wentOutIds, setWentOutIds] = useState<string[]>([]);
  const [activePlayerId, setActivePlayerId] = useState<string>(orderedPlayers[0]?.id ?? '');
  const [inputMode, setInputMode] = useState<InputMode>('quickpick');

  const findNextPendingPlayer = useCallback(
    (
      currentId: string,
      nextDrafts: Record<string, string>,
      nextWentOut: string[]
    ): string => {
      const idx = orderedPlayers.findIndex((p) => p.id === currentId);
      for (let offset = 1; offset <= orderedPlayers.length; offset++) {
        const candidate = orderedPlayers[(idx + offset) % orderedPlayers.length];
        if (!nextWentOut.includes(candidate.id) && nextDrafts[candidate.id] === '') {
          return candidate.id;
        }
      }
      for (let offset = 1; offset <= orderedPlayers.length; offset++) {
        const candidate = orderedPlayers[(idx + offset) % orderedPlayers.length];
        if (!nextWentOut.includes(candidate.id)) {
          return candidate.id;
        }
      }
      return orderedPlayers[(idx + 1) % orderedPlayers.length]?.id ?? currentId;
    },
    [orderedPlayers]
  );

  const handleToggleWentOut = (playerId: string) => {
    const isAlreadyOut = wentOutIds.includes(playerId);
    if (isAlreadyOut) {
      const nextOut = wentOutIds.filter((id) => id !== playerId);
      setWentOutIds(nextOut);
      setDrafts((prev) => ({ ...prev, [playerId]: '' }));
      setCardTaps((prev) => ({ ...prev, [playerId]: [] }));
      setActivePlayerId(playerId);
    } else {
      const nextOut = [...wentOutIds, playerId];
      const nextDrafts = { ...drafts, [playerId]: '0' };
      setWentOutIds(nextOut);
      setDrafts(nextDrafts);
      setCardTaps((prev) => ({ ...prev, [playerId]: [] }));
      if (activePlayerId === playerId) {
        setActivePlayerId(findNextPendingPlayer(playerId, nextDrafts, nextOut));
      }
    }
  };

  const handleQuickpickChange = (playerId: string, selected: { value: string | null } | string | null) => {
    const val = typeof selected === 'string' ? selected : selected?.value ?? null;
    setCardTaps((prev) => ({ ...prev, [playerId]: [] }));

    if (val === null || val === '') {
      setWentOutIds((prev) => prev.filter((id) => id !== playerId));
      setDrafts((prev) => ({ ...prev, [playerId]: '' }));
      return;
    }

    if (val !== '0') {
      setWentOutIds((prev) => prev.filter((id) => id !== playerId));
    }
    const nextDrafts = { ...drafts, [playerId]: val };
    setDrafts(nextDrafts);
    setActivePlayerId(findNextPendingPlayer(playerId, nextDrafts, wentOutIds));
  };

  const handleCardTap = (pts: number) => {
    if (!activePlayerId) return;
    if (wentOutIds.includes(activePlayerId)) {
      setWentOutIds((prev) => prev.filter((id) => id !== activePlayerId));
    }
    const existingVal = parseInt(drafts[activePlayerId] || '0', 10) || 0;
    const nextVal = Math.min(9999, existingVal + pts);
    setDrafts((prev) => ({ ...prev, [activePlayerId]: String(nextVal) }));
    setCardTaps((prev) => ({
      ...prev,
      [activePlayerId]: [...(prev[activePlayerId] ?? []), pts],
    }));
  };

  const handleUndoCardTap = () => {
    if (!activePlayerId) return;
    const taps = cardTaps[activePlayerId] ?? [];
    if (taps.length === 0) return;
    const removed = taps[taps.length - 1];
    const nextTaps = taps.slice(0, -1);
    const existingVal = parseInt(drafts[activePlayerId] || '0', 10) || 0;
    const nextVal = Math.max(0, existingVal - removed);
    setCardTaps((prev) => ({ ...prev, [activePlayerId]: nextTaps }));
    setDrafts((prev) => ({
      ...prev,
      [activePlayerId]: nextTaps.length === 0 && nextVal === 0 ? '' : String(nextVal),
    }));
  };

  const handleClearActive = () => {
    if (!activePlayerId) return;
    setWentOutIds((prev) => prev.filter((id) => id !== activePlayerId));
    setCardTaps((prev) => ({ ...prev, [activePlayerId]: [] }));
    setDrafts((prev) => ({ ...prev, [activePlayerId]: '' }));
  };

  const handleAdvance = useCallback(() => {
    if (!activePlayerId) return;
    setActivePlayerId(findNextPendingPlayer(activePlayerId, drafts, wentOutIds));
  }, [activePlayerId, drafts, findNextPendingPlayer, wentOutIds]);

  const missingCount = useMemo(() => {
    return orderedPlayers.filter((p) => drafts[p.id] === '').length;
  }, [drafts, orderedPlayers]);

  const canSave = missingCount === 0;

  const handleSave = useCallback(() => {
    if (!canSave) return;
    const finalScores: Record<string, number> = {};
    for (const p of orderedPlayers) {
      finalScores[p.id] = Math.max(0, parseInt(drafts[p.id] || '0', 10) || 0);
    }
    onSaveRound(finalScores, wentOutIds);
  }, [canSave, drafts, onSaveRound, orderedPlayers, wentOutIds]);

  const activeTaps = cardTaps[activePlayerId] ?? [];
  const cardBreakdown = useMemo(() => {
    if (activeTaps.length === 0) return null;
    const c5 = activeTaps.filter((v) => v === 5).length;
    const c10 = activeTaps.filter((v) => v === 10).length;
    const c50 = activeTaps.filter((v) => v === 50).length;
    const parts: string[] = [];
    if (c5 > 0) parts.push(`${c5}×5`);
    if (c10 > 0) parts.push(`${c10}×10`);
    if (c50 > 0) parts.push(`${c50}×50`);
    return parts.join(' + ');
  }, [activeTaps]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs min-[600px]:items-center min-[600px]:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Score Round ${roundNumber}`}
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl ring-1 ring-slate-200 min-[600px]:max-w-2xl min-[600px]:rounded-3xl dark:bg-slate-900 dark:ring-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sheet Header */}
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-2.5 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Score Round {roundNumber}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {inputMode === 'quickpick'
                ? 'Type to filter or tap a score from the Quickpick grid'
                : 'Select a player and tap cards left in their hand'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close round entry"
            className="rounded-xl p-2 text-slate-400 hover:bg-stone-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="border-b border-stone-100 bg-stone-50/70 px-4 py-2 dark:border-slate-800/80 dark:bg-slate-950/40">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-200/80 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setInputMode('quickpick')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold transition ${
                inputMode === 'quickpick'
                  ? 'bg-teal-700 text-white shadow-xs dark:bg-teal-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Grid2X2 className="h-4 w-4" />
              Quickpick Grid
            </button>
            <button
              type="button"
              onClick={() => setInputMode('cards')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold transition ${
                inputMode === 'cards'
                  ? 'bg-amber-600 text-white shadow-xs dark:bg-amber-500 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Layers className="h-4 w-4" />
              Swoop Cards
            </button>
          </div>
        </div>

        {/* Scrollable Middle: Went-out selector + Player List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-2.5">
          {/* Step 1: Who went out? */}
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Who went out? (0 pts)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {orderedPlayers.map((p) => {
                const isOut = wentOutIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleToggleWentOut(p.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-sm font-semibold transition active:scale-95 ${
                      isOut
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950'
                        : 'border-emerald-200/90 bg-white text-slate-700 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-emerald-600'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: isOut ? '#ffffff' : p.color }}
                    />
                    {p.name}
                    {isOut && <span>★</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Players List */}
          <div className="grid grid-cols-1 gap-2 min-[600px]:grid-cols-2">
            {orderedPlayers.map((player) => {
              const isActive = player.id === activePlayerId;
              const isOut = wentOutIds.includes(player.id);
              const raw = drafts[player.id];
              const hasValue = raw !== '';
              const enteredNum = hasValue ? parseInt(raw, 10) || 0 : 0;
              const projected = baseTotals[player.id] + enteredNum;
              const willBust = game.targetScore !== null && projected >= game.targetScore;

              if (inputMode === 'quickpick') {
                return (
                  <div
                    key={player.id}
                    style={{
                      backgroundColor: hexToRgba(player.color, isDark ? 0.16 : 0.08),
                      borderColor: hexToRgba(player.color, isDark ? 0.42 : 0.3),
                    }}
                    className="relative flex items-center justify-between gap-2.5 overflow-hidden rounded-2xl border px-3 py-2 pl-4 transition"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-1"
                      style={{ backgroundColor: player.color }}
                    />
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PlayerAvatar name={player.name} color={player.color} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold text-slate-900 dark:text-white">
                          {player.name}
                        </p>
                        <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          Total: {baseTotals[player.id]}
                          {hasValue && (
                            <span
                              className={`font-semibold ${
                                willBust
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-teal-700 dark:text-teal-300'
                              }`}
                            >
                              {' '}
                              → {projected}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isOut ? (
                        <button
                          type="button"
                          onClick={() => handleToggleWentOut(player.id)}
                          title="Tap to change score"
                          className="tabular-nums flex h-[40px] w-[104px] items-center justify-center rounded-xl border border-emerald-300 bg-emerald-100/90 px-2 text-sm font-bold text-emerald-800 transition hover:bg-emerald-200/70 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        >
                          0 ★ Out
                        </button>
                      ) : (
                        <QuickpickSelector
                          className="swoop-qp"
                          items={SWOOP_SCORE_ITEMS}
                          selectedValue={hasValue ? raw : null}
                          onTimeChange={(item) => handleQuickpickChange(player.id, item)}
                          placeholder="Score"
                          columns={5}
                          width="104px"
                          popupWidth="288px"
                          filterMode="prefix-first"
                          allowCustomNumeric
                          fixedPopup
                          inputMode="numeric"
                        />
                      )}
                    </div>
                  </div>
                );
              }

              // Swoop Cards mode row
              return (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => setActivePlayerId(player.id)}
                  className={`flex w-full items-center justify-between rounded-2xl border px-3 py-2 text-left transition ${
                    isActive
                      ? 'border-teal-600 bg-teal-50/90 ring-2 ring-teal-600/20 dark:border-teal-400 dark:bg-teal-950/50 dark:ring-teal-400/20'
                      : 'border-stone-200 bg-stone-50/60 hover:bg-stone-100/70 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full transition ${
                        isActive ? 'bg-teal-600 dark:bg-teal-400' : 'bg-transparent'
                      }`}
                    />
                    <PlayerAvatar name={player.name} color={player.color} size="xs" />
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-slate-900 dark:text-white">
                        {player.name}
                      </p>
                      <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                        Total: {baseTotals[player.id]}
                        {hasValue && (
                          <span
                            className={`font-semibold ${
                              willBust
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-teal-700 dark:text-teal-300'
                            }`}
                          >
                            {' '}
                            → {projected}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isOut ? (
                      <span className="tabular-nums rounded-xl bg-emerald-100 px-3 py-1 text-base font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        0 ★
                      </span>
                    ) : (
                      <span
                        className={`tabular-nums min-w-[68px] rounded-xl px-3 py-1 text-right text-xl font-bold ${
                          hasValue
                            ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-stone-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700'
                            : isActive
                              ? 'bg-white/80 text-teal-600 ring-1 ring-teal-300 dark:bg-slate-900 dark:text-teal-400 dark:ring-teal-700'
                              : 'text-slate-400 dark:text-slate-600'
                        }`}
                      >
                        {hasValue ? raw : isActive ? '0?' : '—'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Dock */}
        <div className="pb-safe border-t border-stone-200 bg-stone-50 px-4 pt-2.5 dark:border-slate-800 dark:bg-slate-950">
          {inputMode === 'cards' && (
            <div className="mb-2.5 space-y-2">
              <div className="grid grid-cols-3 gap-2">
                {SWOOP_CARDS.map((card) => {
                  const tone = CARD_TONE_CLASSES[card.value] ?? CARD_TONE_CLASSES[5];
                  return (
                    <button
                      key={card.value}
                      type="button"
                      onClick={() => handleCardTap(card.value)}
                      className={`flex flex-col items-center justify-center rounded-2xl border py-2.5 shadow-2xs transition active:scale-95 ${tone.box}`}
                    >
                      <span className={`tabular-nums text-xl font-extrabold sm:text-2xl ${tone.value}`}>
                        {card.label}
                      </span>
                      <span className="mt-0.5 text-xs font-semibold text-slate-600 sm:text-sm dark:text-slate-400">
                        {card.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1 truncate rounded-xl bg-white px-3 py-2 text-sm font-medium text-slate-600 ring-1 ring-stone-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800">
                  {cardBreakdown ? (
                    <span className="tabular-nums">
                      {cardBreakdown} = <strong>{drafts[activePlayerId] || 0}</strong>
                    </span>
                  ) : (
                    <span>Tap cards left in hand to sum</span>
                  )}
                </div>
                {drafts[activePlayerId] !== '' && (
                  <button
                    type="button"
                    onClick={handleClearActive}
                    aria-label="Clear active player score"
                    className="inline-flex h-10 items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 text-sm font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  disabled={activeTaps.length === 0}
                  onClick={handleUndoCardTap}
                  className="inline-flex h-10 items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Undo2 className="h-4 w-4" />
                  Undo
                </button>
                <button
                  type="button"
                  onClick={handleAdvance}
                  className="inline-flex h-10 items-center gap-0.5 rounded-xl border border-teal-200 bg-teal-50 px-3 text-sm font-bold text-teal-800 dark:border-teal-800 dark:bg-teal-950/70 dark:text-teal-200"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Save Round CTA */}
          <button
            type="button"
            disabled={!canSave}
            onClick={handleSave}
            className="flex w-full items-center justify-center rounded-2xl bg-emerald-600 py-3 text-base font-bold text-white shadow-md transition hover:bg-emerald-700 active:scale-[0.99] disabled:bg-stone-300 disabled:text-stone-500 disabled:shadow-none sm:text-lg dark:bg-emerald-600 dark:hover:bg-emerald-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
          >
            {canSave
              ? `Save Round ${roundNumber}`
              : `Enter ${missingCount} more ${missingCount === 1 ? 'score' : 'scores'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
