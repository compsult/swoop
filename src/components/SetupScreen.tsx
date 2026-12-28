import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  History,
  Moon,
  MoreVertical,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { RenamePlayerResult } from '../lib/gameState';
import { hexToRgba, PLAYER_COLORS } from '../lib/scoring';
import { TARGET_SCORE_ITEMS } from '../lib/swoopOptions';
import { QuickpickSelector } from '../quickpick';
import { PlayerAvatar } from './PlayerAvatar';
import { WelcomeModal } from './WelcomeModal';
import type { ActiveGame, RosterPlayer, ThemePreference } from '../types';

interface SetupScreenProps {
  roster: RosterPlayer[];
  selectedPlayerIds: string[];
  targetScore: number | null;
  activeGame: ActiveGame | null;
  historyCount: number;
  theme: ThemePreference;
  isDark: boolean;
  showWelcome: boolean;
  onDismissWelcome: () => void;
  onAddPlayer: (name: string) => { status: 'added' | 'selected-existing' | 'invalid'; name?: string };
  onToggleSelect: (playerId: string) => void;
  onMoveSelected: (playerId: string, direction: -1 | 1) => void;
  onClearSelected: () => void;
  onRenamePlayer: (playerId: string, newName: string) => RenamePlayerResult;
  onChangePlayerColor: (playerId: string, color: string) => void;
  onDeletePlayer: (playerId: string) => void;
  onChangeTargetScore: (target: number | null) => void;
  onStartGame: () => void;
  onResumeGame: () => void;
  onResetCurrentGame: () => void;
  onOpenHistory: () => void;
  onToggleTheme: () => void;
}

const PRESET_GOALS: Array<{ label: string; value: number | null }> = [
  { label: '300', value: 300 },
  { label: '500', value: 500 },
  { label: 'Unlimited', value: null },
];

export function SetupScreen({
  roster,
  selectedPlayerIds,
  targetScore,
  activeGame,
  historyCount,
  isDark,
  showWelcome,
  onDismissWelcome,
  onAddPlayer,
  onToggleSelect,
  onMoveSelected,
  onClearSelected,
  onRenamePlayer,
  onChangePlayerColor,
  onDeletePlayer,
  onChangeTargetScore,
  onStartGame,
  onResumeGame,
  onResetCurrentGame,
  onOpenHistory,
  onToggleTheme,
}: SetupScreenProps) {
  const [newName, setNewName] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [highlightAddInput, setHighlightAddInput] = useState(false);
  const [confirmResetGame, setConfirmResetGame] = useState(false);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editNameValue, setEditNameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [showCustomGoal, setShowCustomGoal] = useState(
    targetScore !== null && targetScore !== 300 && targetScore !== 500
  );
  const [customGoalInput, setCustomGoalInput] = useState(
    targetScore !== null && targetScore !== 300 && targetScore !== 500 ? String(targetScore) : '250'
  );
  const [customGoalError, setCustomGoalError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 2600);
    return () => window.clearTimeout(t);
  }, [feedback]);

  useEffect(() => {
    if (!highlightAddInput) return;
    const t = window.setTimeout(() => setHighlightAddInput(false), 1800);
    return () => window.clearTimeout(t);
  }, [highlightAddInput]);

  useEffect(() => {
    setConfirmResetGame(false);
  }, [activeGame?.id]);

  const focusAddPlayerInput = () => {
    setHighlightAddInput(true);
    inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    inputRef.current?.focus();
  };

  const handleStartAddingFromWelcome = () => {
    onDismissWelcome();
    focusAddPlayerInput();
  };

  const sortedRoster = useMemo(() => {
    return [...roster].sort((a, b) => {
      if (b.lastPlayedAt !== a.lastPlayedAt) return b.lastPlayedAt - a.lastPlayedAt;
      return a.name.localeCompare(b.name);
    });
  }, [roster]);

  const selectedPlayers = useMemo(() => {
    const map = new Map(roster.map((p) => [p.id, p]));
    return selectedPlayerIds
      .map((id) => map.get(id))
      .filter((p): p is RosterPlayer => Boolean(p));
  }, [roster, selectedPlayerIds]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAddPlayer(newName);
    if (res.status === 'added') {
      setNewName('');
      inputRef.current?.focus();
    } else if (res.status === 'selected-existing') {
      setFeedback(`${res.name} is already in your roster — selected!`);
      setNewName('');
    }
  };

  useEffect(() => {
    if (!editingPlayerId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingPlayerId(null);
        setRenameError(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingPlayerId]);

  const editingPlayer = roster.find((p) => p.id === editingPlayerId) ?? null;

  const openEditModal = (player: RosterPlayer) => {
    setEditingPlayerId(player.id);
    setEditNameValue(player.name);
    setRenameError(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlayer) return;
    const res = onRenamePlayer(editingPlayer.id, editNameValue);
    if (!res.ok) {
      setRenameError(res.error ?? 'Unable to rename player.');
      return;
    }
    setRenameError(null);
    setEditingPlayerId(null);
  };

  const isCustomActive =
    showCustomGoal || (targetScore !== null && targetScore !== 300 && targetScore !== 500);

  const needsMorePlayersInRoster = roster.length < 2;
  const playersNeededToAdd = Math.max(0, 2 - roster.length);

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-lg flex-col min-[600px]:max-w-2xl">
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-stone-200/80 bg-white/90 px-4 py-2.5 backdrop-blur-md sm:px-5 sm:py-3 dark:border-slate-800/80 dark:bg-slate-950/90">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Swoop Scorekeeper
            </h1>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Lowest score wins · Cards 5 / 10 / 50
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {historyCount > 0 && (
            <button
              type="button"
              onClick={onOpenHistory}
              aria-label="Past games"
              className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-sm font-semibold text-amber-800 shadow-2xs hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950"
            >
              <History className="h-4 w-4" />
              <span className="tabular-nums">{historyCount}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-white text-slate-600 shadow-2xs hover:bg-stone-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 space-y-3.5 px-4 pt-3 pb-24 sm:space-y-4 sm:px-5 sm:pt-4">
        {/* Resume / Reset Active Game Card */}
        {activeGame && (
          <section className="rounded-2xl border border-amber-300 bg-amber-50/90 p-3.5 shadow-2xs dark:border-amber-700/70 dark:bg-amber-950/45">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500 dark:bg-amber-400" />
                  <span className="text-sm font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                    Game in Progress · Round {activeGame.rounds.length + 1}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-base font-medium text-slate-800 dark:text-slate-200">
                  {activeGame.players.map((p) => p.name).join(', ')}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (activeGame.rounds.length === 0) {
                      onResetCurrentGame();
                      setFeedback('Current game reset — saved players kept.');
                    } else {
                      setConfirmResetGame((prev) => !prev);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white/90 px-3 py-2 text-sm font-bold text-amber-900 shadow-2xs transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 active:scale-95 dark:border-amber-700/70 dark:bg-slate-900/70 dark:text-amber-200 dark:hover:border-rose-700 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={onResumeGame}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-sm font-bold text-white shadow-xs transition hover:bg-amber-700 active:scale-95 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Resume
                </button>
              </div>
            </div>

            {confirmResetGame && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/90 pt-3 dark:border-amber-800/60">
                <p className="text-sm font-medium text-amber-950 dark:text-amber-200">
                  Reset this game and start anew? Saved players will stay.
                </p>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmResetGame(false)}
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-stone-50 dark:border-amber-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmResetGame(false);
                      onResetCurrentGame();
                      setFeedback('Current game reset — saved players kept.');
                    }}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-bold text-white shadow-2xs hover:bg-rose-700 active:scale-95 dark:bg-rose-600 dark:hover:bg-rose-500"
                  >
                    Reset Game
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Add Player Form */}
        <section
          className={
            needsMorePlayersInRoster
              ? `rounded-2xl border-2 border-indigo-300 bg-indigo-50/75 p-4 shadow-sm transition dark:border-indigo-700/80 dark:bg-indigo-950/35 ${
                  highlightAddInput ? 'ring-4 ring-indigo-500/35 dark:ring-indigo-400/35' : ''
                }`
              : ''
          }
        >
          {needsMorePlayersInRoster && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white dark:bg-indigo-500">
                  1
                </span>
                <label
                  htmlFor="add-player-input"
                  className="text-sm font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-200"
                >
                  Add Players to Start
                </label>
              </div>
              <span className="rounded-full bg-indigo-600/10 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
                {roster.length === 0 ? 'Need 2+ players' : '1 more needed'}
              </span>
            </div>
          )}

          <form onSubmit={handleAddSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <UserPlus className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-indigo-500 dark:text-indigo-400" />
              <input
                id="add-player-input"
                ref={inputRef}
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={
                  roster.length === 0
                    ? 'Enter first player name...'
                    : roster.length === 1
                      ? 'Enter a second player name...'
                      : 'Add a player (saved automatically)...'
                }
                maxLength={24}
                className={`w-full rounded-xl border bg-white py-3 pr-3 pl-11 text-base font-medium text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-400 ${
                  needsMorePlayersInRoster
                    ? 'border-indigo-300 dark:border-indigo-700'
                    : 'border-indigo-200 dark:border-indigo-900/70'
                }`}
              />
            </div>
            <button
              type="submit"
              disabled={!newName.trim()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-3 text-base font-semibold text-white shadow-xs transition hover:bg-indigo-700 active:scale-95 disabled:opacity-40 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              <Plus className="h-5 w-5" />
              Add
            </button>
          </form>

          {needsMorePlayersInRoster && !feedback && (
            <p className="mt-2.5 text-sm text-indigo-800/85 dark:text-indigo-200/85">
              {roster.length === 0
                ? 'Type a name and tap Add. Players are saved automatically for next time.'
                : 'Great! Add at least 1 more player so you can start the game.'}
            </p>
          )}
          {feedback && (
            <p className="mt-2.5 text-sm font-medium text-indigo-700 dark:text-indigo-300">{feedback}</p>
          )}
        </section>

        {/* Table Seating Order Strip (when >= 1 selected) */}
        {selectedPlayers.length > 0 && (
          <section className="rounded-2xl border border-sky-200/90 bg-sky-50/70 p-3.5 shadow-2xs dark:border-sky-900/60 dark:bg-sky-950/30">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-sm font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
                Playing Tonight ({selectedPlayers.length}) · Table Order
              </span>
              <button
                type="button"
                onClick={onClearSelected}
                className="text-sm font-semibold text-sky-700 hover:text-rose-600 dark:text-sky-400 dark:hover:text-rose-400"
              >
                Clear
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedPlayers.map((player, idx) => (
                <div
                  key={player.id}
                  style={{
                    backgroundColor: hexToRgba(player.color, isDark ? 0.24 : 0.13),
                    borderColor: hexToRgba(player.color, isDark ? 0.55 : 0.4),
                  }}
                  className="flex items-center gap-1 rounded-xl border py-1.5 pr-1.5 pl-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  <span
                    className="tabular-nums mr-0.5 text-xs font-extrabold"
                    style={{ color: player.color }}
                  >
                    {idx + 1}.
                  </span>
                  <span className="max-w-[120px] truncate">{player.name}</span>
                  {selectedPlayers.length > 1 && (
                    <div className="ml-0.5 flex items-center">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveSelected(player.id, -1)}
                        aria-label={`Move ${player.name} earlier`}
                        className="rounded p-1 text-slate-500 hover:bg-black/10 hover:text-slate-900 disabled:opacity-25 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === selectedPlayers.length - 1}
                        onClick={() => onMoveSelected(player.id, 1)}
                        aria-label={`Move ${player.name} later`}
                        className="rounded p-1 text-slate-500 hover:bg-black/10 hover:text-slate-900 disabled:opacity-25 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleSelect(player.id)}
                    aria-label={`Deselect ${player.name}`}
                    className="rounded p-1 text-slate-500 hover:bg-black/10 hover:text-rose-600 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-rose-400"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Saved Player Roster */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Saved Roster ({roster.length})
            </h2>
            {roster.length > 0 && (
              <span className="text-sm text-slate-400 dark:text-slate-500">
                Tap players to select
              </span>
            )}
          </div>

          {roster.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-indigo-200 bg-white/80 px-5 py-8 text-center dark:border-indigo-900/60 dark:bg-slate-900/50">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                <Users className="h-6 w-6" />
              </div>
              <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                No players added yet
              </p>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                Add at least 2 players above to start a Swoop game. Everyone you add is remembered
                in this browser.
              </p>
              <button
                type="button"
                onClick={focusAddPlayerInput}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-indigo-700 active:scale-95 dark:bg-indigo-500 dark:hover:bg-indigo-400"
              >
                <UserPlus className="h-4 w-4" />
                Add First Player
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 min-[600px]:grid-cols-2 md:grid-cols-3">
              {sortedRoster.map((player) => {
                const seatIndex = selectedPlayerIds.indexOf(player.id);
                const isSelected = seatIndex !== -1;

                return (
                  <div
                    key={player.id}
                    style={
                      isSelected
                        ? {
                            backgroundColor: hexToRgba(player.color, isDark ? 0.2 : 0.11),
                            borderColor: hexToRgba(player.color, isDark ? 0.65 : 0.55),
                          }
                        : {
                            borderLeftWidth: '3px',
                            borderLeftColor: player.color,
                          }
                    }
                    className={`group relative flex items-center rounded-2xl border transition ${
                      isSelected
                        ? 'shadow-xs'
                        : 'border-stone-200 bg-white hover:border-stone-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleSelect(player.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 py-2.5 pr-1 pl-2.5 text-left"
                    >
                      <div className="relative">
                        <PlayerAvatar name={player.name} color={player.color} size="sm" />
                        {isSelected && (
                          <span
                            className="absolute -right-1 -bottom-1 flex h-4 w-4 items-center justify-center rounded-full text-white ring-2 ring-white dark:ring-slate-900"
                            style={{ backgroundColor: player.color }}
                          >
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-semibold text-slate-900 dark:text-white">
                          {player.name}
                        </p>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {isSelected
                            ? `Seat ${seatIndex + 1}`
                            : player.gamesPlayed > 0
                              ? `${player.gamesPlayed} ${player.gamesPlayed === 1 ? 'game' : 'games'}`
                              : 'Tap to play'}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(player)}
                      aria-label={`Manage ${player.name}`}
                      className="mr-1.5 flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-black/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200"
                    >
                      <MoreVertical className="h-5 w-5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Game Target Score */}
        <section className="rounded-2xl border border-violet-200/80 bg-violet-50/50 p-3.5 shadow-2xs sm:p-4 dark:border-violet-900/60 dark:bg-violet-950/25">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1">
            <h2 className="text-sm font-bold uppercase tracking-wider text-violet-800 dark:text-violet-300">
              Target Score
            </h2>
            <span className="text-sm font-medium text-violet-700/80 dark:text-violet-300/80">
              {targetScore === null ? 'Play as many rounds as you like' : `Ends at ${targetScore} pts`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 min-[600px]:grid-cols-4">
            {PRESET_GOALS.map((preset) => {
              const active = !showCustomGoal && targetScore === preset.value;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setShowCustomGoal(false);
                    setCustomGoalError(null);
                    onChangeTargetScore(preset.value);
                  }}
                  className={`rounded-xl border py-2 text-base font-semibold transition ${
                    active
                      ? 'border-violet-600 bg-violet-600 text-white shadow-xs dark:border-violet-500 dark:bg-violet-600'
                      : 'border-violet-200/80 bg-white text-slate-700 hover:bg-violet-50 dark:border-violet-900/60 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-violet-950/50'
                  }`}
                >
                  {preset.label}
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
                  onChangeTargetScore(parsed);
                } else {
                  setCustomGoalError('Enter at least 10 points.');
                }
              }}
              className={`rounded-xl border py-2 text-base font-semibold transition ${
                isCustomActive
                  ? 'border-violet-600 bg-violet-600 text-white shadow-xs dark:border-violet-500 dark:bg-violet-600'
                  : 'border-violet-200/80 bg-white text-slate-700 hover:bg-violet-50 dark:border-violet-900/60 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-violet-950/50'
              }`}
            >
              Custom
            </button>
          </div>

          {isCustomActive && (
            <div className="mt-3 space-y-1.5">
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
                      onChangeTargetScore(num);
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
                <span className="text-sm text-slate-500 dark:text-slate-400">points</span>
              </div>
              {customGoalError && (
                <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {customGoalError}
                </p>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Sticky Bottom CTA */}
      <div className="pb-safe fixed right-0 bottom-0 left-0 z-20 border-t border-stone-200/90 bg-stone-50/95 px-4 pt-2.5 backdrop-blur-md sm:px-5 dark:border-slate-800/90 dark:bg-slate-950/95">
        <div className="mx-auto max-w-lg min-[600px]:max-w-2xl">
          {needsMorePlayersInRoster ? (
            <button
              type="button"
              onClick={focusAddPlayerInput}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-indigo-300 bg-indigo-50 py-3 text-base font-bold text-indigo-700 shadow-2xs transition hover:bg-indigo-100 active:scale-[0.99] sm:text-lg dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-950"
            >
              <UserPlus className="h-5 w-5" />
              {roster.length === 0
                ? 'Add at least 2 players to start'
                : `Add ${playersNeededToAdd} more player to start`}
            </button>
          ) : (
            <button
              type="button"
              disabled={selectedPlayers.length < 2}
              onClick={onStartGame}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-base font-bold text-white shadow-md transition hover:bg-emerald-700 active:scale-[0.99] disabled:bg-stone-300 disabled:text-stone-500 disabled:shadow-none sm:text-lg dark:bg-emerald-600 dark:hover:bg-emerald-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
            >
              {selectedPlayers.length < 2
                ? `Select ${2 - selectedPlayers.length} more ${2 - selectedPlayers.length === 1 ? 'player' : 'players'} to start`
                : `Start Game (${selectedPlayers.length} Players)`}
            </button>
          )}
        </div>
      </div>

      {/* First-Load Welcome Popup */}
      {showWelcome && (
        <WelcomeModal
          onStartAdding={handleStartAddingFromWelcome}
          onClose={onDismissWelcome}
        />
      )}

      {/* Edit Player Modal */}
      {editingPlayer && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-3 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Player"
          onClick={() => {
            setEditingPlayerId(null);
            setRenameError(null);
          }}
        >
          <div
            className="animate-sheet-up max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <PlayerAvatar name={editNameValue || editingPlayer.name} color={editingPlayer.color} size="sm" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Edit Player</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingPlayerId(null);
                  setRenameError(null);
                }}
                aria-label="Close"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Name
                </label>
                <input
                  type="text"
                  value={editNameValue}
                  onChange={(e) => {
                    setEditNameValue(e.target.value);
                    if (renameError) setRenameError(null);
                  }}
                  maxLength={24}
                  autoFocus
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-base font-semibold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                {renameError && (
                  <p role="alert" className="mt-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {renameError}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Color
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {PLAYER_COLORS.map((color) => {
                    const active = editingPlayer.color === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => onChangePlayerColor(editingPlayer.id, color)}
                        aria-label={`Select color ${color}`}
                        className={`flex h-10 items-center justify-center rounded-xl transition ${
                          active ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900' : ''
                        }`}
                        style={{ backgroundColor: color }}
                      >
                        {active && <Check className="h-5 w-5 text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    onDeletePlayer(editingPlayer.id);
                    setEditingPlayerId(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                  Remove
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-base font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  Done
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
