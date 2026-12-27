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
  Sparkles,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { hexToRgba, PLAYER_COLORS } from '../lib/scoring';
import { TARGET_SCORE_ITEMS } from '../lib/swoopOptions';
import { QuickpickSelector } from '../quickpick';
import { PlayerAvatar } from './PlayerAvatar';
import type { ActiveGame, RosterPlayer, ThemePreference } from '../types';

interface SetupScreenProps {
  roster: RosterPlayer[];
  selectedPlayerIds: string[];
  targetScore: number | null;
  activeGame: ActiveGame | null;
  historyCount: number;
  theme: ThemePreference;
  isDark: boolean;
  onAddPlayer: (name: string) => { status: 'added' | 'selected-existing' | 'invalid'; name?: string };
  onToggleSelect: (playerId: string) => void;
  onMoveSelected: (playerId: string, direction: -1 | 1) => void;
  onClearSelected: () => void;
  onRenamePlayer: (playerId: string, newName: string) => void;
  onChangePlayerColor: (playerId: string, color: string) => void;
  onDeletePlayer: (playerId: string) => void;
  onChangeTargetScore: (target: number | null) => void;
  onStartGame: () => void;
  onResumeGame: () => void;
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
  onOpenHistory,
  onToggleTheme,
}: SetupScreenProps) {
  const [newName, setNewName] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editNameValue, setEditNameValue] = useState('');
  const [showCustomGoal, setShowCustomGoal] = useState(
    targetScore !== null && targetScore !== 300 && targetScore !== 500
  );
  const [customGoalInput, setCustomGoalInput] = useState(
    targetScore !== null && targetScore !== 300 && targetScore !== 500 ? String(targetScore) : '250'
  );

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 2600);
    return () => window.clearTimeout(t);
  }, [feedback]);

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

  const editingPlayer = roster.find((p) => p.id === editingPlayerId) ?? null;

  const openEditModal = (player: RosterPlayer) => {
    setEditingPlayerId(player.id);
    setEditNameValue(player.name);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlayer) return;
    const trimmed = editNameValue.trim();
    if (trimmed) {
      onRenamePlayer(editingPlayer.id, trimmed);
    }
    setEditingPlayerId(null);
  };

  const isCustomActive =
    showCustomGoal || (targetScore !== null && targetScore !== 300 && targetScore !== 500);

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-stone-200/80 bg-white/90 px-4 py-3.5 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              Swoop Scorekeeper
            </h1>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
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
              className="flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50/80 px-2.5 py-2 text-xs font-semibold text-amber-800 shadow-2xs hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950"
            >
              <History className="h-3.5 w-3.5" />
              <span className="tabular-nums">{historyCount}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-slate-600 shadow-2xs hover:bg-stone-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 space-y-5 px-4 pt-4 pb-32">
        {/* Resume Active Game Card */}
        {activeGame && (
          <button
            type="button"
            onClick={onResumeGame}
            className="flex w-full items-center justify-between rounded-2xl border border-amber-300 bg-amber-50/90 p-3.5 text-left shadow-2xs transition hover:bg-amber-100/80 active:scale-[0.99] dark:border-amber-700/70 dark:bg-amber-950/45 dark:hover:bg-amber-950/75"
          >
            <div className="min-w-0 pr-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-2 w-2 rounded-full bg-amber-500 dark:bg-amber-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Game in Progress · Round {activeGame.rounds.length + 1}
                </span>
              </div>
              <p className="mt-0.5 truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                {activeGame.players.map((p) => p.name).join(', ')}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white shadow-xs dark:bg-amber-500 dark:text-slate-950">
              <Play className="h-3.5 w-3.5 fill-current" />
              Resume
            </span>
          </button>
        )}

        {/* Add Player Form */}
        <section>
          <form onSubmit={handleAddSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <UserPlus className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-indigo-400" />
              <input
                ref={inputRef}
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Add a player (saved automatically)..."
                maxLength={24}
                className="w-full rounded-xl border border-indigo-200 bg-white py-3 pr-3 pl-10 text-sm font-medium text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-indigo-900/70 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
              />
            </div>
            <button
              type="submit"
              disabled={!newName.trim()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 active:scale-95 disabled:opacity-40 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </form>
          {feedback && (
            <p className="mt-2 text-xs font-medium text-indigo-700 dark:text-indigo-300">{feedback}</p>
          )}
        </section>

        {/* Table Seating Order Strip (when >= 1 selected) */}
        {selectedPlayers.length > 0 && (
          <section className="rounded-2xl border border-sky-200/90 bg-sky-50/70 p-3.5 shadow-2xs dark:border-sky-900/60 dark:bg-sky-950/30">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
                Playing Tonight ({selectedPlayers.length}) · Table Order
              </span>
              <button
                type="button"
                onClick={onClearSelected}
                className="text-xs font-semibold text-sky-700 hover:text-rose-600 dark:text-sky-400 dark:hover:text-rose-400"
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
                  className="flex items-center gap-1 rounded-xl border py-1 pr-1 pl-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
                >
                  <span
                    className="tabular-nums mr-0.5 text-[11px] font-extrabold"
                    style={{ color: player.color }}
                  >
                    {idx + 1}.
                  </span>
                  <span className="max-w-[96px] truncate">{player.name}</span>
                  {selectedPlayers.length > 1 && (
                    <div className="ml-0.5 flex items-center">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveSelected(player.id, -1)}
                        aria-label={`Move ${player.name} earlier`}
                        className="rounded p-0.5 text-slate-500 hover:bg-black/10 hover:text-slate-900 disabled:opacity-25 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <ArrowLeft className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === selectedPlayers.length - 1}
                        onClick={() => onMoveSelected(player.id, 1)}
                        aria-label={`Move ${player.name} later`}
                        className="rounded p-0.5 text-slate-500 hover:bg-black/10 hover:text-slate-900 disabled:opacity-25 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleSelect(player.id)}
                    aria-label={`Deselect ${player.name}`}
                    className="rounded p-0.5 text-slate-500 hover:bg-black/10 hover:text-rose-600 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-rose-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Saved Player Roster */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Saved Roster ({roster.length})
            </h2>
            {roster.length > 0 && (
              <span className="text-xs text-slate-400 dark:text-slate-500">
                Tap players to select
              </span>
            )}
          </div>

          {roster.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white/70 px-5 py-10 text-center dark:border-slate-800 dark:bg-slate-900/50">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                <Users className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Add your Swoop players above
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Everyone you add is remembered in this browser so next game night is just a quick
                tap away.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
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
                      className="flex min-w-0 flex-1 items-center gap-2.5 py-3 pr-1 pl-3 text-left"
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
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {player.name}
                        </p>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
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
                      className="mr-1.5 flex h-8 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-black/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Game Target Score */}
        <section className="rounded-2xl border border-violet-200/80 bg-violet-50/50 p-4 shadow-2xs dark:border-violet-900/60 dark:bg-violet-950/25">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-violet-800 dark:text-violet-300">
              Target Score
            </h2>
            <span className="text-xs font-medium text-violet-700/80 dark:text-violet-300/80">
              {targetScore === null ? 'Play as many rounds as you like' : `Ends at ${targetScore} pts`}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {PRESET_GOALS.map((preset) => {
              const active = !showCustomGoal && targetScore === preset.value;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setShowCustomGoal(false);
                    onChangeTargetScore(preset.value);
                  }}
                  className={`rounded-xl border py-2.5 text-sm font-semibold transition ${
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
                if (parsed > 0) onChangeTargetScore(parsed);
              }}
              className={`rounded-xl border py-2.5 text-sm font-semibold transition ${
                isCustomActive
                  ? 'border-violet-600 bg-violet-600 text-white shadow-xs dark:border-violet-500 dark:bg-violet-600'
                  : 'border-violet-200/80 bg-white text-slate-700 hover:bg-violet-50 dark:border-violet-900/60 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-violet-950/50'
              }`}
            >
              Custom
            </button>
          </div>

          {isCustomActive && (
            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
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
                    return;
                  }
                  setCustomGoalInput(val);
                  const num = parseInt(val, 10);
                  if (num >= 10) onChangeTargetScore(num);
                }}
                placeholder="End score"
                columns={5}
                width="124px"
                popupWidth="264px"
                filterMode="prefix-first"
                allowCustomNumeric
                fixedPopup
                inputMode="numeric"
              />
              <span className="text-xs text-slate-500 dark:text-slate-400">points</span>
            </div>
          )}
        </section>
      </main>

      {/* Sticky Bottom CTA */}
      <div className="pb-safe fixed right-0 bottom-0 left-0 z-20 border-t border-stone-200/90 bg-stone-50/95 px-4 pt-3 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-950/95">
        <div className="mx-auto max-w-lg">
          <button
            type="button"
            disabled={selectedPlayers.length < 2}
            onClick={onStartGame}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-base font-bold text-white shadow-md transition hover:bg-emerald-700 active:scale-[0.99] disabled:bg-stone-300 disabled:text-stone-500 disabled:shadow-none dark:bg-emerald-600 dark:hover:bg-emerald-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
          >
            {selectedPlayers.length < 2
              ? `Select ${2 - selectedPlayers.length} more ${2 - selectedPlayers.length === 1 ? 'player' : 'players'} to start`
              : `Start Game (${selectedPlayers.length} Players)`}
          </button>
        </div>
      </div>

      {/* Edit Player Modal */}
      {editingPlayer && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-3 backdrop-blur-xs sm:items-center"
          onClick={() => setEditingPlayerId(null)}
        >
          <div
            className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <PlayerAvatar name={editNameValue || editingPlayer.name} color={editingPlayer.color} size="sm" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Edit Player</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingPlayerId(null)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Name
                </label>
                <input
                  type="text"
                  value={editNameValue}
                  onChange={(e) => setEditNameValue(e.target.value)}
                  maxLength={24}
                  autoFocus
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-500 dark:text-slate-400">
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
                        className={`flex h-9 items-center justify-center rounded-xl transition ${
                          active ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900' : ''
                        }`}
                        style={{ backgroundColor: color }}
                      >
                        {active && <Check className="h-4 w-4 text-white" />}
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
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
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
