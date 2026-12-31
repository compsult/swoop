import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  Flag,
  Moon,
  MoreHorizontal,
  RotateCcw,
  Sparkles,
  Sun,
  Trophy,
  Undo2,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import {
  DEFAULT_APPLAUSE_DURATION_SEC,
  playApplauseSound,
  primeCelebrationAudio,
  type ApplausePlayback,
} from '../lib/celebrationAudio';
import { computeStandings, hexToRgba, resolveRoundDraft } from '../lib/scoring';
import { SWOOP_SCORE_ITEMS, TARGET_SCORE_ITEMS } from '../lib/swoopOptions';
import { QuickpickSelector } from '../quickpick';
import { ConfettiBurst } from './ConfettiBurst';
import { EditScoreModal } from './EditScoreModal';
import { PlayerAvatar } from './PlayerAvatar';
import type { ActiveGame, RosterPlayer } from '../types';

interface ScoreboardScreenProps {
  game: ActiveGame;
  roster: RosterPlayer[];
  isDark: boolean;
  onGoToSetup: () => void;
  onToggleTheme: () => void;
  onAddRound: (scores: Record<string, number>, wentOutIds: string[]) => void;
  onEditRoundScore: (roundId: string, playerId: string, score: number, wentOut: boolean) => void;
  onUndoLastRound: () => void;
  onKeepPlaying: () => void;
  onFinishGame: () => void;
  onRematch: () => void;
  onUpdateTargetScore: (targetScore: number | null) => void;
  onAddLatePlayer: (nameOrId: { rosterId?: string; newName?: string }, startingScore: number) => void;
  onRemovePlayerFromGame: (playerId: string) => void;
}

type SortMode = 'rank' | 'table';

export function ScoreboardScreen({
  game,
  roster,
  isDark,
  onGoToSetup,
  onToggleTheme,
  onAddRound,
  onEditRoundScore,
  onUndoLastRound,
  onKeepPlaying,
  onFinishGame,
  onRematch,
  onUpdateTargetScore,
  onAddLatePlayer,
  onRemovePlayerFromGame,
}: ScoreboardScreenProps) {
  const [sortMode, setSortMode] = useState<SortMode>('rank');
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, string>>({});
  const [activePlayerId, setActivePlayerId] = useState<string | null>(null);
  const justClosedPlayerIdRef = useRef<string | null>(null);
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);
  const [showWinnerDialog, setShowWinnerDialog] = useState(false);
  const applauseRef = useRef<ApplausePlayback | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [editingCell, setEditingCell] = useState<{
    roundId: string;
    roundNumber: number;
    playerId: string;
    score: number;
    wentOut: boolean;
  } | null>(null);

  // Late player & custom target state inside Game Menu
  const [latePlayerMode, setLatePlayerMode] = useState<'none' | 'add'>('none');
  const [lateNewName, setLateNewName] = useState('');
  const [lateStartMode, setLateStartMode] = useState<'zero' | 'highest'>('highest');
  const [showCustomGoal, setShowCustomGoal] = useState(
    game.targetScore !== null && game.targetScore !== 300 && game.targetScore !== 500
  );
  const [customGoalInput, setCustomGoalInput] = useState(
    game.targetScore !== null && game.targetScore !== 300 && game.targetScore !== 500
      ? String(game.targetScore)
      : '250'
  );
  const [customGoalError, setCustomGoalError] = useState<string | null>(null);
  const [confirmRemovePlayerId, setConfirmRemovePlayerId] = useState<string | null>(null);

  const triggerCelebration = useCallback(() => {
    applauseRef.current?.stop();
    setConfettiBurstKey((k) => k + 1);
    applauseRef.current = playApplauseSound(DEFAULT_APPLAUSE_DURATION_SEC);
  }, []);

  const stopCelebration = useCallback(() => {
    applauseRef.current?.stop();
    applauseRef.current = null;
    setConfettiBurstKey(0);
    setShowWinnerDialog(false);
  }, []);

  useEffect(() => {
    setScoreDrafts({});
    setActivePlayerId(null);
    stopCelebration();
  }, [game.id, stopCelebration]);

  useEffect(() => {
    return () => {
      applauseRef.current?.stop();
      applauseRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!showWinnerDialog) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowWinnerDialog(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showWinnerDialog]);

  useEffect(() => {
    if (!showMenu) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMenu(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showMenu]);

  const standings = useMemo(() => computeStandings(game), [game]);

  const standingsById = useMemo(
    () => new Map(standings.map((s) => [s.player.id, s])),
    [standings]
  );

  const orderedStandings = useMemo(() => {
    if (sortMode === 'rank') return standings;
    return [...standings].sort((a, b) => a.player.seatIndex - b.player.seatIndex);
  }, [sortMode, standings]);

  const tableOrderPlayers = useMemo(
    () => [...game.players].sort((a, b) => a.seatIndex - b.seatIndex),
    [game.players]
  );

  const playerIds = useMemo(() => game.players.map((p) => p.id), [game.players]);

  const draftResolution = useMemo(
    () => resolveRoundDraft(playerIds, scoreDrafts),
    [playerIds, scoreDrafts]
  );

  const assumedWinnerPlayer = useMemo(
    () =>
      draftResolution.assumedWinnerId
        ? game.players.find((p) => p.id === draftResolution.assumedWinnerId) ?? null
        : null,
    [draftResolution.assumedWinnerId, game.players]
  );

  const hasAnyDraft = Object.keys(scoreDrafts).length > 0;

  const handleClearDrafts = () => {
    setScoreDrafts({});
    setActivePlayerId(null);
  };

  const handleSaveScores = () => {
    if (!draftResolution.canSave) return;
    primeCelebrationAudio();
    onAddRound(draftResolution.resolvedScores, draftResolution.wentOutIds);
    setScoreDrafts({});
    setActivePlayerId(null);
  };

  const handlePlayerCardSelect = (playerId: string) => {
    if (justClosedPlayerIdRef.current === playerId) {
      justClosedPlayerIdRef.current = null;
      return;
    }
    justClosedPlayerIdRef.current = null;
    setActivePlayerId(playerId);
  };

  const handleQuickpickClose = (
    playerId: string,
    reason: 'outside' | 'escape' | 'toggle' | 'tab'
  ) => {
    setActivePlayerId((prev) => (prev === playerId ? null : prev));
    if (reason === 'outside') {
      justClosedPlayerIdRef.current = playerId;
      const clear = () => {
        window.setTimeout(() => {
          if (justClosedPlayerIdRef.current === playerId) {
            justClosedPlayerIdRef.current = null;
          }
        }, 0);
      };
      window.addEventListener('pointerup', clear, { once: true });
      window.addEventListener('pointercancel', clear, { once: true });
    }
  };

  const handleInlineQuickpickChange = (
    playerId: string,
    selected: { value: string | null } | string | null
  ) => {
    const val = typeof selected === 'string' ? selected : selected?.value ?? null;
    if (val === null || val === '') {
      setScoreDrafts((prev) => {
        const next = { ...prev };
        delete next[playerId];
        return next;
      });
      return;
    }
    setScoreDrafts((prev) => ({ ...prev, [playerId]: val }));
    setActivePlayerId((prev) => (prev === playerId ? null : prev));
  };

  const targetHit = useMemo(
    () => game.rounds.length > 0 && standings.some((s) => s.isBusted),
    [game.rounds.length, standings]
  );
  const showGameOverCard = game.finished || (targetHit && !game.continuedPastTarget);
  const isGameWon = showGameOverCard && game.rounds.length > 0;

  const prevWinStateRef = useRef<{ gameId: string; won: boolean }>({
    gameId: game.id,
    won: isGameWon,
  });

  useEffect(() => {
    const prev = prevWinStateRef.current;
    const sameGame = prev.gameId === game.id;
    if (isGameWon && (!sameGame || !prev.won)) {
      triggerCelebration();
      setShowWinnerDialog(true);
    } else if (!isGameWon && prev.won) {
      stopCelebration();
    }
    prevWinStateRef.current = { gameId: game.id, won: isGameWon };
  }, [game.id, isGameWon, triggerCelebration, stopCelebration]);

  const winners = useMemo(() => standings.filter((s) => s.rank === 1), [standings]);
  const highestScore = useMemo(
    () => standings.reduce((max, s) => Math.max(max, s.total), 0),
    [standings]
  );

  const availableRosterPlayers = useMemo(() => {
    const activeIds = new Set(game.players.map((p) => p.id));
    return roster.filter((r) => !activeIds.has(r.id));
  }, [game.players, roster]);

  const editingPlayer = editingCell
    ? game.players.find((p) => p.id === editingCell.playerId) ?? null
    : null;

  const nextRoundNum = game.rounds.length + 1;

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-lg flex-col min-[600px]:max-w-2xl">
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-stone-200/80 bg-white/90 px-3 py-2.5 backdrop-blur-md sm:px-5 sm:py-3 dark:border-slate-800/80 dark:bg-slate-950/90">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onGoToSetup}
            aria-label="Back to setup"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white text-slate-700 shadow-2xs hover:bg-stone-100 sm:h-10 sm:w-10 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base dark:text-white">
              {hasAnyDraft
                ? `Round ${nextRoundNum} Scores`
                : game.rounds.length === 0
                  ? 'New Game'
                  : `After Round ${game.rounds.length}`}
            </h1>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-300">
                {game.targetScore ? `Goal ${game.targetScore}` : 'Unlimited'}
              </span>
              <span className="hidden truncate text-xs text-slate-500 min-[420px]:inline dark:text-slate-400">
                Low wins
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {hasAnyDraft && (
            <button
              type="button"
              onClick={handleClearDrafts}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-stone-100 active:scale-95 sm:h-10 sm:px-3.5 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            disabled={!draftResolution.canSave}
            onClick={handleSaveScores}
            className="inline-flex h-9 items-center gap-1 rounded-xl bg-emerald-600 px-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 active:scale-95 disabled:bg-stone-200 disabled:text-stone-400 disabled:shadow-none sm:h-10 sm:px-3.5 sm:text-sm dark:bg-emerald-600 dark:hover:bg-emerald-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
          >
            <Check className="h-4 w-4" />
            Save Scores
          </button>
          {!hasAnyDraft && (
            <>
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isDark ? 'Light mode' : 'Dark mode'}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-slate-600 shadow-2xs hover:bg-stone-100 sm:h-10 sm:w-10 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {isDark ? <Sun className="h-4.5 w-4.5 sm:h-5 sm:w-5" /> : <Moon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLatePlayerMode('none');
                  setConfirmRemovePlayerId(null);
                  setCustomGoalError(null);
                  const isCustom =
                    game.targetScore !== null &&
                    game.targetScore !== 300 &&
                    game.targetScore !== 500;
                  setShowCustomGoal(isCustom);
                  setCustomGoalInput(isCustom ? String(game.targetScore) : '250');
                  setShowMenu(true);
                }}
                aria-label="Game menu"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-slate-700 shadow-2xs hover:bg-stone-100 sm:h-10 sm:w-10 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <MoreHorizontal className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 space-y-3.5 px-3.5 pt-3 pb-6 sm:space-y-4 sm:px-5 sm:pt-4">
        {/* Game Over / Winner Card */}
        {isGameWon && (
          <section className="rounded-3xl border border-amber-300/90 bg-gradient-to-br from-amber-50 via-white to-teal-50 p-5 shadow-sm dark:border-amber-500/40 dark:from-amber-950/40 dark:via-slate-900 dark:to-teal-950/40">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => {
                  primeCelebrationAudio();
                  triggerCelebration();
                }}
                title="Replay confetti & applause"
                aria-label="Replay confetti and applause"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-amber-950 shadow-xs transition hover:scale-105 hover:bg-amber-300 active:scale-95"
              >
                <Trophy className="h-6 w-6" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  {targetHit && game.targetScore
                    ? `${game.targetScore}-Point Limit Reached`
                    : 'Final Standings'}
                </p>
                <h2 className="mt-0.5 text-xl font-extrabold text-slate-900 dark:text-white">
                  {winners.length > 1
                    ? `Tie! ${winners.map((w) => w.player.name).join(' & ')}`
                    : `${winners[0]?.player.name} wins!`}
                </h2>
                <p className="tabular-nums text-sm font-medium text-slate-600 dark:text-slate-300">
                  Winning score: {winners[0]?.total ?? 0} pts across {game.rounds.length}{' '}
                  {game.rounds.length === 1 ? 'round' : 'rounds'}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onRematch}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
              {!game.finished && (
                <button
                  type="button"
                  onClick={onKeepPlaying}
                  className="rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Keep Playing
                </button>
              )}
              <button
                type="button"
                onClick={onGoToSetup}
                className="rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                New Setup
              </button>
            </div>
          </section>
        )}

        {/* Standings + Round History (stacked vertically across all viewports) */}
        <div className="space-y-4">
        {(!isGameWon || hasAnyDraft) && (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-white shadow-md transition ${
              draftResolution.canSave
                ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 ring-2 ring-emerald-400/40 dark:from-emerald-600 dark:to-teal-600'
                : 'bg-gradient-to-r from-teal-700 to-indigo-700 ring-2 ring-teal-500/30 dark:from-teal-600 dark:to-indigo-600'
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-base font-extrabold leading-tight sm:text-lg">
                  {assumedWinnerPlayer
                    ? `${assumedWinnerPlayer.name} assumed winner (0 ★)`
                    : draftResolution.canSave
                      ? 'All scores entered!'
                      : draftResolution.remainingPlayerIds.length === 1
                        ? `Tap ${game.players.find((p) => p.id === draftResolution.remainingPlayerIds[0])?.name ?? 'last player'} to enter score`
                        : 'Tap a player to enter score'}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-white/90 sm:text-sm">
                  {assumedWinnerPlayer || draftResolution.canSave
                    ? 'Tap Save Scores above to record this round'
                    : draftResolution.remainingPlayerIds.length === 1
                      ? '1 score remaining before saving'
                      : 'Leave the round winner blank (auto 0 ★)'}
                </p>
              </div>
            </div>
            <span className="tabular-nums shrink-0 rounded-xl bg-white/20 px-2.5 py-1 text-xs font-extrabold tracking-wide text-white sm:text-sm">
              Round {nextRoundNum}
            </span>
          </div>
        )}

        {/* Standings / Running Tally Cards */}
        <section aria-label="Running Tally">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Standings
            </h2>
            <button
              type="button"
              onClick={() => setSortMode((m) => (m === 'rank' ? 'table' : 'rank'))}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800/70 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-950"
            >
              <ArrowUpDown className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              {sortMode === 'rank' ? 'Rank' : 'Table'}
            </button>
          </div>
          <div
            className={`grid grid-cols-1 gap-2.5 ${
              orderedStandings.length >= 4 ? 'min-[600px]:grid-cols-2' : ''
            }`}
          >
            {orderedStandings.map((entry) => {
              const isActive = activePlayerId === entry.player.id;
              const draftRaw = scoreDrafts[entry.player.id];
              const hasDraft = draftRaw !== undefined && draftRaw !== '';
              const isAssumedWinner =
                hasAnyDraft && draftResolution.assumedWinnerId === entry.player.id;
              const enteredScore = hasDraft
                ? (draftResolution.resolvedScores[entry.player.id] ?? 0)
                : isAssumedWinner
                  ? 0
                  : null;
              const displayTotal =
                enteredScore !== null ? entry.total + enteredScore : entry.total;
              const displayBusted =
                game.targetScore !== null && displayTotal >= game.targetScore;
              const displayProgressPct =
                game.targetScore !== null && game.targetScore > 0
                  ? Math.min(100, Math.round((displayTotal / game.targetScore) * 100))
                  : 0;

              const progressColor = displayBusted
                ? '#e11d48'
                : displayProgressPct >= 90
                  ? '#f43f5e'
                  : displayProgressPct >= 75
                    ? '#f59e0b'
                    : entry.player.color;

              const ringClass = isActive
                ? 'ring-2 ring-teal-500 dark:ring-teal-400'
                : isAssumedWinner
                  ? 'ring-2 ring-emerald-500/80 dark:ring-emerald-400/70'
                  : hasDraft
                    ? 'ring-1 ring-teal-500/50 dark:ring-teal-400/40'
                    : entry.isLeader && !displayBusted
                      ? 'ring-2 ring-amber-400/70 hover:ring-teal-400/70 dark:ring-amber-400/50'
                      : 'hover:ring-2 hover:ring-teal-400/60 dark:hover:ring-teal-500/50';

              return (
                <div
                  key={entry.player.id}
                  role={!isActive ? 'button' : undefined}
                  tabIndex={!isActive ? 0 : undefined}
                  aria-label={!isActive ? `Enter score for ${entry.player.name}` : undefined}
                  onClick={!isActive ? () => handlePlayerCardSelect(entry.player.id) : undefined}
                  onKeyDown={
                    !isActive
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handlePlayerCardSelect(entry.player.id);
                          }
                        }
                      : undefined
                  }
                  style={{
                    backgroundColor: hexToRgba(entry.player.color, isDark ? 0.2 : 0.1),
                    borderColor: displayBusted
                      ? isDark
                        ? 'rgba(244, 63, 94, 0.7)'
                        : 'rgba(225, 29, 72, 0.55)'
                      : hexToRgba(entry.player.color, isDark ? 0.45 : 0.32),
                  }}
                  className={`relative cursor-pointer select-none overflow-hidden rounded-2xl border p-3 pl-4 shadow-2xs transition ${ringClass}`}
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-1"
                    style={{ backgroundColor: entry.player.color }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <div className="tabular-nums flex w-5 shrink-0 items-center justify-center text-sm font-bold text-slate-600 dark:text-slate-300">
                        {entry.isLeader ? (
                          <Trophy className="h-4.5 w-4.5 text-amber-500" />
                        ) : (
                          `${entry.rank}`
                        )}
                      </div>
                      <PlayerAvatar name={entry.player.name} color={entry.player.color} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-base font-bold text-slate-900 dark:text-white">
                            {entry.player.name}
                          </p>
                          {displayBusted && game.targetScore && (
                            <span className="rounded-md bg-rose-600 px-1.5 py-0.5 text-xs font-bold text-white">
                              {game.targetScore}+
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                          {isActive ? (
                            <span className="tabular-nums">Current: {entry.total}</span>
                          ) : isAssumedWinner ? (
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              Assumed winner
                            </span>
                          ) : hasDraft && enteredScore === 0 ? (
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              Round winner
                            </span>
                          ) : hasDraft ? (
                            <span className="tabular-nums">Was {entry.total}</span>
                          ) : hasAnyDraft ? (
                            <span className="font-semibold text-teal-700 dark:text-teal-300">
                              Tap to enter score
                            </span>
                          ) : (
                            <>
                              <span>Seat {entry.player.seatIndex + 1}</span>
                              {entry.player.startingScore > 0 && (
                                <span>· Started +{entry.player.startingScore}</span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {isActive ? (
                      <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                        <QuickpickSelector
                          className="swoop-qp"
                          items={SWOOP_SCORE_ITEMS}
                          selectedValue={hasDraft ? draftRaw : null}
                          onTimeChange={(item) =>
                            handleInlineQuickpickChange(entry.player.id, item)
                          }
                          onClose={(reason) => handleQuickpickClose(entry.player.id, reason)}
                          autoOpen
                          placeholder="Score"
                          columns={5}
                          width="104px"
                          popupWidth="288px"
                          filterMode="prefix-first"
                          allowCustomNumeric
                          fixedPopup
                          inputMode="numeric"
                        />
                      </div>
                    ) : hasAnyDraft ? (
                      <div className="flex shrink-0 items-center gap-2">
                        {enteredScore !== null ? (
                          <span
                            className={`tabular-nums rounded-lg px-2 py-0.5 text-xs font-bold sm:text-sm ${
                              enteredScore === 0
                                ? 'bg-emerald-600 text-white shadow-2xs dark:bg-emerald-500 dark:text-slate-950'
                                : enteredScore >= 50
                                  ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300/80 dark:bg-amber-950/90 dark:text-amber-300 dark:ring-amber-700/60'
                                  : 'bg-teal-600 text-white shadow-2xs dark:bg-teal-500 dark:text-slate-950'
                            }`}
                          >
                            {enteredScore === 0 ? '0 ★' : `+${enteredScore}`}
                          </span>
                        ) : (
                          <span className="rounded-lg border border-dashed border-teal-500/60 bg-white/75 px-2 py-0.5 text-xs font-bold text-teal-700 dark:border-teal-400/50 dark:bg-slate-900/70 dark:text-teal-300">
                            + ?
                          </span>
                        )}
                        <span className="tabular-nums min-w-[40px] text-right text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
                          {displayTotal}
                        </span>
                      </div>
                    ) : (
                      <div className="flex shrink-0 items-center gap-2">
                        {entry.lastRoundScore !== null && (
                          <span
                            className={`tabular-nums rounded-lg px-2 py-0.5 text-xs font-bold sm:text-sm ${
                              entry.lastRoundWentOut
                                ? 'bg-emerald-600 text-white shadow-2xs dark:bg-emerald-500 dark:text-slate-950'
                                : entry.lastRoundScore >= 50
                                  ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300/80 dark:bg-amber-950/90 dark:text-amber-300 dark:ring-amber-700/60'
                                  : 'bg-white/80 text-slate-700 ring-1 ring-black/5 dark:bg-slate-900/75 dark:text-slate-200 dark:ring-white/10'
                            }`}
                          >
                            {entry.lastRoundWentOut ? '0 ★' : `+${entry.lastRoundScore}`}
                          </span>
                        )}
                        <span className="tabular-nums min-w-[40px] text-right text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
                          {entry.total}
                        </span>
                      </div>
                    )}
                  </div>

                  {game.targetScore !== null && (
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-black/10 dark:bg-slate-950/70 dark:ring-white/10">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(displayTotal > 0 ? 3 : 0, displayProgressPct)}%`,
                          backgroundColor: progressColor,
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Round-by-Round History Table */}
        <section aria-label="Round History">
          {game.rounds.length === 0 ? (
            <div className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white/85 shadow-2xs dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex items-center justify-between border-b border-stone-200/70 bg-stone-50/80 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/80">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Round History
                </h2>
                <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                  0 rounds
                </span>
              </div>
              <div className="px-5 py-8 text-center">
                <Sparkles className="mx-auto mb-2 h-6 w-6 text-teal-600 dark:text-teal-400" />
                <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
                  Ready for Round 1
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Tap any player above when the first hand wraps up.
                </p>
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-indigo-200/80 bg-white shadow-2xs dark:border-indigo-900/50 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-indigo-100 bg-indigo-50/40 px-4 py-2 dark:border-indigo-900/50 dark:bg-indigo-950/30">
                <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-800/80 dark:text-indigo-300">
                  Round History
                </h2>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Tap any score to edit
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-base">
                  <thead>
                    <tr className="border-b border-indigo-200/80 bg-indigo-50/80 text-sm font-bold text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-200">
                      <th className="sticky left-0 z-10 bg-indigo-50 px-3 py-2 text-left dark:bg-indigo-950">
                        Round
                      </th>
                      {tableOrderPlayers.map((p) => (
                        <th key={p.id} className="min-w-[68px] px-2.5 py-2 text-right">
                          <span className="inline-flex max-w-[88px] items-center justify-end gap-1 truncate">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: p.color }}
                            />
                            <span className="truncate">{p.name}</span>
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-slate-800/80">
                    {game.rounds.map((round) => (
                      <tr key={round.id} className="hover:bg-stone-50/70 dark:hover:bg-slate-800/30">
                        <td className="tabular-nums sticky left-0 z-10 bg-white px-3 py-1.5 text-sm font-bold text-slate-400 dark:bg-slate-900 dark:text-slate-500">
                          {round.roundNumber}
                        </td>
                        {tableOrderPlayers.map((p) => {
                          const score = round.scores[p.id];
                          const wentOut = round.wentOutIds.includes(p.id);

                          if (typeof score !== 'number') {
                            return (
                              <td
                                key={p.id}
                                className="px-2.5 py-1.5 text-right text-sm text-slate-300 dark:text-slate-700"
                              >
                                —
                              </td>
                            );
                          }

                          return (
                            <td key={p.id} className="p-1 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingCell({
                                    roundId: round.id,
                                    roundNumber: round.roundNumber,
                                    playerId: p.id,
                                    score,
                                    wentOut,
                                  })
                                }
                                className={`tabular-nums inline-flex w-full items-center justify-end rounded-lg px-2 py-1.5 text-base font-semibold transition hover:bg-teal-50 hover:text-teal-800 active:scale-95 dark:hover:bg-teal-950/60 dark:hover:text-teal-200 ${
                                  wentOut
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-slate-800 dark:text-slate-200'
                                }`}
                              >
                                {wentOut ? '0 ★' : score}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-indigo-200 bg-indigo-50/70 font-bold dark:border-indigo-900/70 dark:bg-indigo-950/40">
                      <td className="sticky left-0 z-10 bg-indigo-50 px-3 py-2 text-sm uppercase tracking-wider text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                        Tot
                      </td>
                      {tableOrderPlayers.map((p) => {
                        const s = standingsById.get(p.id);
                        return (
                          <td
                            key={p.id}
                            className={`tabular-nums px-2.5 py-2 text-right text-base font-extrabold ${
                              s?.isBusted
                                ? 'text-rose-600 dark:text-rose-400'
                                : s?.isLeader
                                  ? 'text-teal-700 dark:text-teal-300'
                                  : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {s?.total ?? 0}
                          </td>
                        );
                      })}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </section>
        </div>
      </main>

      {/* Confetti Celebration Overlay */}
      <ConfettiBurst
        burstKey={confettiBurstKey}
        onComplete={() => setConfettiBurstKey(0)}
      />

      {/* Prominent Winner Celebration Dialog */}
      {showWinnerDialog && isGameWon && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="winner-dialog-title"
          onClick={() => setShowWinnerDialog(false)}
        >
          <div
            className="animate-sheet-up relative w-full max-w-sm overflow-hidden rounded-3xl border border-amber-300/90 bg-gradient-to-b from-amber-50 via-white to-white p-6 text-center shadow-2xl dark:border-amber-500/50 dark:from-amber-950/70 dark:via-slate-900 dark:to-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowWinnerDialog(false)}
              aria-label="Close winner dialog"
              className="absolute top-3.5 right-3.5 rounded-xl p-1.5 text-slate-400 hover:bg-black/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200"
            >
              <X className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                primeCelebrationAudio();
                triggerCelebration();
              }}
              title="Replay confetti & applause"
              aria-label="Replay celebration"
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 text-amber-950 shadow-lg ring-4 ring-amber-200/80 transition hover:scale-105 active:scale-95 dark:ring-amber-500/30"
            >
              <Trophy className="h-9 w-9" />
            </button>

            <p className="mt-4 text-xs font-extrabold uppercase tracking-widest text-amber-700 dark:text-amber-300">
              {targetHit && game.targetScore
                ? `${game.targetScore}-Point Limit Reached`
                : 'Game Complete'}
            </p>

            <h2
              id="winner-dialog-title"
              className="mt-1 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl dark:text-white"
            >
              {winners.length > 1
                ? `Tie! ${winners.map((w) => w.player.name).join(' & ')}`
                : `${winners[0]?.player.name} Wins!`}
            </h2>

            <div className="mt-3 flex items-center justify-center gap-2">
              {winners.map((w) => (
                <PlayerAvatar
                  key={w.player.id}
                  name={w.player.name}
                  color={w.player.color}
                  size="sm"
                />
              ))}
              <span className="tabular-nums rounded-full bg-emerald-100 px-3 py-1 text-sm font-extrabold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                {winners[0]?.total ?? 0} pts · {game.rounds.length}{' '}
                {game.rounds.length === 1 ? 'round' : 'rounds'}
              </span>
            </div>

            <div className="mt-6 border-t border-stone-200/90 pt-4 dark:border-slate-800">
              <p className="text-base font-bold text-slate-900 dark:text-white">
                Start a new game?
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Same players, all scores reset to 0
              </p>
              <div className="mt-3 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowWinnerDialog(false)}
                  className="flex-1 rounded-xl border border-stone-300 bg-white py-2.5 text-sm font-bold text-slate-700 transition hover:bg-stone-100 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowWinnerDialog(false);
                    onRematch();
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  <RotateCcw className="h-4 w-4" />
                  Yes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Cell Modal */}
      {editingCell && editingPlayer && (
        <EditScoreModal
          player={editingPlayer}
          roundNumber={editingCell.roundNumber}
          initialScore={editingCell.score}
          initialWentOut={editingCell.wentOut}
          onSave={(score, wentOut) => {
            primeCelebrationAudio();
            onEditRoundScore(editingCell.roundId, editingCell.playerId, score, wentOut);
            setEditingCell(null);
          }}
          onClose={() => setEditingCell(null)}
        />
      )}

      {/* Game Menu Modal */}
      {showMenu && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-3 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Game Options"
          onClick={() => setShowMenu(false)}
        >
          <div
            className="animate-sheet-up max-h-[85vh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Game Options</h2>
              <button
                type="button"
                onClick={() => setShowMenu(false)}
                aria-label="Close menu"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {latePlayerMode === 'add' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Add Late Player
                  </h3>
                  <button
                    type="button"
                    onClick={() => setLatePlayerMode('none')}
                    className="text-sm font-semibold text-teal-700 dark:text-teal-400"
                  >
                    Back
                  </button>
                </div>

                <div>
                  <p className="mb-1.5 text-sm font-semibold text-slate-500 dark:text-slate-400">
                    Starting score
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setLateStartMode('highest')}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-bold ${
                        lateStartMode === 'highest'
                          ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-400 dark:bg-teal-950/60 dark:text-teal-200'
                          : 'border-stone-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Match Highest ({highestScore})
                    </button>
                    <button
                      type="button"
                      onClick={() => setLateStartMode('zero')}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-bold ${
                        lateStartMode === 'zero'
                          ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-400 dark:bg-teal-950/60 dark:text-teal-200'
                          : 'border-stone-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Start at 0
                    </button>
                  </div>
                </div>

                {availableRosterPlayers.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-sm font-semibold text-slate-500 dark:text-slate-400">
                      From saved roster
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {availableRosterPlayers.map((rp) => (
                        <button
                          key={rp.id}
                          type="button"
                          onClick={() => {
                            onAddLatePlayer(
                              { rosterId: rp.id },
                              lateStartMode === 'highest' ? highestScore : 0
                            );
                            setShowMenu(false);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-semibold text-slate-800 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <PlayerAvatar name={rp.name} color={rp.color} size="xs" />
                          {rp.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!lateNewName.trim()) return;
                    onAddLatePlayer(
                      { newName: lateNewName.trim() },
                      lateStartMode === 'highest' ? highestScore : 0
                    );
                    setLateNewName('');
                    setShowMenu(false);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={lateNewName}
                    onChange={(e) => setLateNewName(e.target.value)}
                    placeholder="Or type new player name..."
                    maxLength={24}
                    className="flex-1 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2.5 text-base text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={!lateNewName.trim()}
                    className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40 dark:bg-teal-600"
                  >
                    Add
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Target score switcher */}
                <div>
                  <p className="mb-1.5 text-sm font-semibold text-slate-500 dark:text-slate-400">
                    Target score
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: '300', value: 300 as number | null },
                      { label: '500', value: 500 as number | null },
                      { label: 'Unlimited', value: null as number | null },
                    ].map((opt) => {
                      const active = !showCustomGoal && game.targetScore === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => {
                            setShowCustomGoal(false);
                            setCustomGoalError(null);
                            onUpdateTargetScore(opt.value);
                          }}
                          className={`rounded-xl border py-2.5 text-sm font-bold transition ${
                            active
                              ? 'border-violet-600 bg-violet-600 text-white dark:border-violet-500 dark:bg-violet-600'
                              : 'border-violet-200/80 bg-violet-50/60 text-slate-700 hover:bg-violet-100/70 dark:border-violet-900/60 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-violet-950/50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setShowCustomGoal(true);
                        const parsed = parseInt(customGoalInput, 10);
                        if (parsed >= 10) {
                          setCustomGoalError(null);
                          onUpdateTargetScore(parsed);
                        } else {
                          setCustomGoalError('Enter at least 10 points.');
                        }
                      }}
                      className={`rounded-xl border py-2.5 text-sm font-bold transition ${
                        showCustomGoal ||
                        (game.targetScore !== null &&
                          game.targetScore !== 300 &&
                          game.targetScore !== 500)
                          ? 'border-violet-600 bg-violet-600 text-white dark:border-violet-500 dark:bg-violet-600'
                          : 'border-violet-200/80 bg-violet-50/60 text-slate-700 hover:bg-violet-100/70 dark:border-violet-900/60 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-violet-950/50'
                      }`}
                    >
                      Custom
                    </button>
                  </div>

                  {(showCustomGoal ||
                    (game.targetScore !== null &&
                      game.targetScore !== 300 &&
                      game.targetScore !== 500)) && (
                    <div className="mt-2.5 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          End score:
                        </span>
                        <QuickpickSelector
                          className="swoop-qp"
                          items={TARGET_SCORE_ITEMS}
                          selectedValue={customGoalInput || null}
                          onTimeChange={(selected) => {
                            const val =
                              typeof selected === 'string' ? selected : selected?.value ?? null;
                            if (!val) {
                              setCustomGoalInput('');
                              setCustomGoalError('Enter at least 10 points.');
                              return;
                            }
                            setCustomGoalInput(val);
                            const num = parseInt(val, 10);
                            if (num >= 10) {
                              setCustomGoalError(null);
                              onUpdateTargetScore(num);
                            } else {
                              setCustomGoalError('Enter at least 10 points.');
                            }
                          }}
                          placeholder="End score"
                          columns={5}
                          width="132px"
                          popupWidth="288px"
                          filterMode="prefix-first"
                          allowCustomNumeric
                          fixedPopup
                          inputMode="numeric"
                        />
                        <span className="text-sm text-slate-500 dark:text-slate-400">pts</span>
                      </div>
                      {customGoalError && (
                        <p
                          role="alert"
                          className="text-xs font-semibold text-rose-600 dark:text-rose-400"
                        >
                          {customGoalError}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 border-t border-stone-200 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={game.rounds.length === 0}
                    onClick={() => {
                      handleClearDrafts();
                      onUndoLastRound();
                      setShowMenu(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-base font-semibold text-slate-700 hover:bg-stone-100 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Undo2 className="h-5 w-5 text-slate-400" />
                    Undo Round {game.rounds.length || ''}
                  </button>

                  <button
                    type="button"
                    onClick={() => setLatePlayerMode('add')}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-base font-semibold text-slate-700 hover:bg-stone-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <UserPlus className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                    Add Late Player
                  </button>

                  {game.rounds.length > 0 && !game.finished && (
                    <button
                      type="button"
                      onClick={() => {
                        primeCelebrationAudio();
                        onFinishGame();
                        setShowMenu(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-base font-semibold text-slate-700 hover:bg-stone-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Flag className="h-5 w-5 text-amber-500" />
                      End Game & Record Result
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onRematch();
                      setShowMenu(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-base font-semibold text-slate-700 hover:bg-stone-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                    Rematch (Same Players)
                  </button>
                </div>

                {game.players.length > 2 && (
                  <div className="border-t border-stone-200 pt-3 dark:border-slate-800">
                    <p className="mb-1.5 text-sm font-semibold text-slate-500 dark:text-slate-400">
                      Remove from current game
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {tableOrderPlayers.map((p) => {
                        const isPendingConfirm = confirmRemovePlayerId === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              setConfirmRemovePlayerId(isPendingConfirm ? null : p.id)
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
                              isPendingConfirm
                                ? 'border-rose-400 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'border-stone-200 text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-rose-800 dark:hover:bg-rose-950/40 dark:hover:text-rose-300'
                            }`}
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                            {p.name}
                          </button>
                        );
                      })}
                    </div>
                    {confirmRemovePlayerId && (() => {
                      const targetPlayer = tableOrderPlayers.find(
                        (p) => p.id === confirmRemovePlayerId
                      );
                      if (!targetPlayer) return null;
                      return (
                        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/80 px-3 py-2 dark:border-rose-900/70 dark:bg-rose-950/40">
                          <span className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                            Remove {targetPlayer.name} from this game?
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmRemovePlayerId(null)}
                              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onRemovePlayerFromGame(targetPlayer.id);
                                setConfirmRemovePlayerId(null);
                                setShowMenu(false);
                              }}
                              className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-rose-700"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
