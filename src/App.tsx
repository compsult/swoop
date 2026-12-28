import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { HistoryModal } from './components/HistoryModal';
import { ScoreboardScreen } from './components/ScoreboardScreen';
import { SetupScreen } from './components/SetupScreen';
import {
  addLatePlayerInState,
  changePlayerColorInState,
  removePlayerFromGameInState,
  renamePlayerInState,
  restoreDeletedPlayerInState,
  syncHistoryWithGame,
  undoLastRoundInState,
  updateTargetScoreInState,
  type DeletedPlayerUndo,
  type RenamePlayerResult,
} from './lib/gameState';
import {
  createCompletedGameRecord,
  createId,
  pickNextColor,
} from './lib/scoring';
import { loadAppState, saveAppState, STORAGE_KEY } from './lib/storage';
import { useViewportProfile } from './lib/viewport';
import type { ActiveGame, AppState, GamePlayer, RosterPlayer } from './types';

type Screen = 'setup' | 'game';

export default function App() {
  useViewportProfile();

  // Load initial state once; if this is the first visit, immediately mark hasSeenWelcome
  // in state (so we only persist once) while still displaying the welcome modal this session.
  const initialBootRef = useRef<{
    state: AppState;
    showWelcome: boolean;
    needsInitialPersist: boolean;
  } | null>(null);

  if (initialBootRef.current === null) {
    const loaded = loadAppState();
    const shouldShowWelcome =
      !loaded.hasSeenWelcome && loaded.roster.length === 0 && !loaded.activeGame;
    const initialState = loaded.hasSeenWelcome ? loaded : { ...loaded, hasSeenWelcome: true };
    initialBootRef.current = {
      state: initialState,
      showWelcome: shouldShowWelcome,
      needsInitialPersist: !loaded.hasSeenWelcome,
    };
  }

  const [state, setState] = useState<AppState>(() => initialBootRef.current!.state);
  const [screen, setScreen] = useState<Screen>(() => (state.activeGame ? 'game' : 'setup'));
  const [showWelcome, setShowWelcome] = useState(() => initialBootRef.current!.showWelcome);
  const [showHistory, setShowHistory] = useState(false);
  const [deletedPlayerUndo, setDeletedPlayerUndo] = useState<DeletedPlayerUndo | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  // Skip writing back to localStorage on initial mount (unless hasSeenWelcome flipped)
  // or when state came directly from another tab's storage event.
  const skipNextSaveRef = useRef(!initialBootRef.current.needsInitialPersist);

  // Persist state changes to localStorage and surface write failures
  useEffect(() => {
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    const result = saveAppState(state);
    if (!result.ok) {
      setStorageWarning(
        'Browser storage is unavailable or full. Changes may not be saved if you close this tab.'
      );
    } else {
      setStorageWarning((prev) => (prev ? null : prev));
    }
  }, [state]);

  // Cross-tab sync: reload state when another tab updates localStorage
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      const synced = loadAppState();
      skipNextSaveRef.current = true;
      setState(synced);
      setScreen((prev) => (prev === 'game' && !synced.activeGame ? 'setup' : prev));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Resolve and apply dark/light theme
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDark = state.theme === 'dark' || (state.theme === 'system' && systemDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Auto-dismiss undo banner after 5s
  useEffect(() => {
    if (!deletedPlayerUndo) return;
    const t = window.setTimeout(() => setDeletedPlayerUndo(null), 5000);
    return () => window.clearTimeout(t);
  }, [deletedPlayerUndo]);

  const handleToggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: isDark ? 'light' : 'dark',
    }));
  };

  // Roster actions
  const handleAddPlayer = (rawName: string) => {
    const trimmed = rawName.trim().slice(0, 24);
    if (!trimmed) return { status: 'invalid' as const };

    const existing = state.roster.find(
      (p) => p.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      setState((prev) => ({
        ...prev,
        selectedPlayerIds: prev.selectedPlayerIds.includes(existing.id)
          ? prev.selectedPlayerIds
          : [...prev.selectedPlayerIds, existing.id],
      }));
      return { status: 'selected-existing' as const, name: existing.name };
    }

    const newPlayer: RosterPlayer = {
      id: createId(),
      name: trimmed,
      color: pickNextColor(state.roster.map((p) => p.color)),
      gamesPlayed: 0,
      lastPlayedAt: Date.now(),
    };

    setState((prev) => ({
      ...prev,
      roster: [...prev.roster, newPlayer],
      selectedPlayerIds: [...prev.selectedPlayerIds, newPlayer.id],
    }));
    return { status: 'added' as const, name: trimmed };
  };

  const handleToggleSelect = (playerId: string) => {
    setState((prev) => {
      const exists = prev.selectedPlayerIds.includes(playerId);
      return {
        ...prev,
        selectedPlayerIds: exists
          ? prev.selectedPlayerIds.filter((id) => id !== playerId)
          : [...prev.selectedPlayerIds, playerId],
      };
    });
  };

  const handleMoveSelected = (playerId: string, direction: -1 | 1) => {
    setState((prev) => {
      const idx = prev.selectedPlayerIds.indexOf(playerId);
      if (idx === -1) return prev;
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= prev.selectedPlayerIds.length) return prev;
      const copy = [...prev.selectedPlayerIds];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return { ...prev, selectedPlayerIds: copy };
    });
  };

  const handleClearSelected = () => {
    setState((prev) => ({ ...prev, selectedPlayerIds: [] }));
  };

  const handleRenamePlayer = (playerId: string, newName: string): RenamePlayerResult => {
    const { state: nextState, result } = renamePlayerInState(state, playerId, newName);
    if (result.ok) {
      setState(nextState);
    }
    return result;
  };

  const handleChangePlayerColor = (playerId: string, color: string) => {
    setState((prev) => changePlayerColorInState(prev, playerId, color));
  };

  const handleDeletePlayer = (playerId: string) => {
    const target = state.roster.find((p) => p.id === playerId);
    if (!target) return;
    const selectedIndex = state.selectedPlayerIds.indexOf(playerId);
    const wasSelected = selectedIndex !== -1;
    setDeletedPlayerUndo({ player: target, wasSelected, selectedIndex });
    setState((prev) => ({
      ...prev,
      roster: prev.roster.filter((p) => p.id !== playerId),
      selectedPlayerIds: prev.selectedPlayerIds.filter((id) => id !== playerId),
    }));
  };

  const handleUndoDeletePlayer = () => {
    if (!deletedPlayerUndo) return;
    const snapshot = deletedPlayerUndo;
    setState((prev) => restoreDeletedPlayerInState(prev, snapshot));
    setDeletedPlayerUndo(null);
  };

  // Start / Rematch game
  const startGameWithPlayers = (gamePlayers: GamePlayer[], targetScore: number | null) => {
    const now = Date.now();
    const activeIdSet = new Set(gamePlayers.map((p) => p.id));

    const newGame: ActiveGame = {
      id: createId(),
      players: gamePlayers,
      rounds: [],
      targetScore,
      startedAt: now,
      continuedPastTarget: false,
      finished: false,
    };

    setState((prev) => {
      // Save previous game to history if it had rounds and wasn't already recorded
      let nextHistory = prev.history;
      if (
        prev.activeGame &&
        prev.activeGame.rounds.length > 0 &&
        !prev.history.some((h) => h.id === prev.activeGame!.id)
      ) {
        nextHistory = [createCompletedGameRecord(prev.activeGame), ...prev.history].slice(0, 30);
      }

      return {
        ...prev,
        activeGame: newGame,
        history: nextHistory,
        roster: prev.roster.map((rp) =>
          activeIdSet.has(rp.id)
            ? { ...rp, gamesPlayed: rp.gamesPlayed + 1, lastPlayedAt: now }
            : rp
        ),
      };
    });

    setScreen('game');
  };

  const handleStartGame = () => {
    const rosterMap = new Map(state.roster.map((p) => [p.id, p]));
    const selected = state.selectedPlayerIds
      .map((id) => rosterMap.get(id))
      .filter((p): p is RosterPlayer => Boolean(p));

    if (selected.length < 2) return;

    const gamePlayers: GamePlayer[] = selected.map((p, idx) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      seatIndex: idx,
      startingScore: 0,
    }));

    startGameWithPlayers(gamePlayers, state.preferredTargetScore);
  };

  const handleRematch = () => {
    if (!state.activeGame) return;
    const ordered = [...state.activeGame.players].sort((a, b) => a.seatIndex - b.seatIndex);
    const freshPlayers: GamePlayer[] = ordered.map((p, idx) => ({
      ...p,
      seatIndex: idx,
      startingScore: 0,
    }));
    startGameWithPlayers(freshPlayers, state.activeGame.targetScore);
  };

  const handleResetCurrentGame = () => {
    setState((prev) => ({
      ...prev,
      activeGame: null,
    }));
  };

  // Active game mutations
  const handleAddRound = (scores: Record<string, number>, wentOutIds: string[]) => {
    setState((prev) => {
      if (!prev.activeGame) return prev;
      const nextRound = {
        id: createId(),
        roundNumber: prev.activeGame.rounds.length + 1,
        scores,
        wentOutIds,
        createdAt: Date.now(),
      };
      const updatedGame: ActiveGame = {
        ...prev.activeGame,
        rounds: [...prev.activeGame.rounds, nextRound],
      };

      return {
        ...prev,
        activeGame: updatedGame,
        history: syncHistoryWithGame(prev.history, updatedGame),
      };
    });
  };

  const handleEditRoundScore = (
    roundId: string,
    playerId: string,
    score: number,
    wentOut: boolean
  ) => {
    setState((prev) => {
      if (!prev.activeGame) return prev;
      const updatedGame: ActiveGame = {
        ...prev.activeGame,
        rounds: prev.activeGame.rounds.map((r) => {
          if (r.id !== roundId) return r;
          const nextWentOut = wentOut
            ? Array.from(new Set([...r.wentOutIds, playerId]))
            : r.wentOutIds.filter((id) => id !== playerId);
          return {
            ...r,
            scores: { ...r.scores, [playerId]: score },
            wentOutIds: nextWentOut,
          };
        }),
      };

      return {
        ...prev,
        activeGame: updatedGame,
        history: syncHistoryWithGame(prev.history, updatedGame),
      };
    });
  };

  const handleUndoLastRound = () => {
    setState((prev) => undoLastRoundInState(prev));
  };

  const handleKeepPlaying = () => {
    setState((prev) => {
      if (!prev.activeGame) return prev;
      return {
        ...prev,
        activeGame: {
          ...prev.activeGame,
          continuedPastTarget: true,
          finished: false,
        },
      };
    });
  };

  const handleFinishGame = () => {
    setState((prev) => {
      if (!prev.activeGame) return prev;
      const finishedGame: ActiveGame = { ...prev.activeGame, finished: true };
      return {
        ...prev,
        activeGame: finishedGame,
        history: syncHistoryWithGame(prev.history, finishedGame),
      };
    });
  };

  const handleUpdateTargetScore = (targetScore: number | null) => {
    setState((prev) => updateTargetScoreInState(prev, targetScore));
  };

  const handleAddLatePlayer = (
    nameOrId: { rosterId?: string; newName?: string },
    startingScore: number
  ) => {
    setState((prev) => addLatePlayerInState(prev, nameOrId, startingScore));
  };

  const handleRemovePlayerFromGame = (playerId: string) => {
    setState((prev) => removePlayerFromGameInState(prev, playerId));
  };

  return (
    <div className="min-h-svh bg-stone-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {storageWarning && (
        <div
          role="alert"
          className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/90 dark:text-amber-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{storageWarning}</span>
          </div>
          <button
            type="button"
            onClick={() => setStorageWarning(null)}
            aria-label="Dismiss storage warning"
            className="rounded p-1 hover:bg-amber-200/60 dark:hover:bg-amber-900/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {screen === 'game' && state.activeGame ? (
        <ScoreboardScreen
          game={state.activeGame}
          roster={state.roster}
          isDark={isDark}
          onGoToSetup={() => setScreen('setup')}
          onToggleTheme={handleToggleTheme}
          onAddRound={handleAddRound}
          onEditRoundScore={handleEditRoundScore}
          onUndoLastRound={handleUndoLastRound}
          onKeepPlaying={handleKeepPlaying}
          onFinishGame={handleFinishGame}
          onRematch={handleRematch}
          onUpdateTargetScore={handleUpdateTargetScore}
          onAddLatePlayer={handleAddLatePlayer}
          onRemovePlayerFromGame={handleRemovePlayerFromGame}
        />
      ) : (
        <SetupScreen
          roster={state.roster}
          selectedPlayerIds={state.selectedPlayerIds}
          targetScore={state.preferredTargetScore}
          activeGame={state.activeGame}
          historyCount={state.history.length}
          theme={state.theme}
          isDark={isDark}
          showWelcome={showWelcome}
          onDismissWelcome={() => setShowWelcome(false)}
          onAddPlayer={handleAddPlayer}
          onToggleSelect={handleToggleSelect}
          onMoveSelected={handleMoveSelected}
          onClearSelected={handleClearSelected}
          onRenamePlayer={handleRenamePlayer}
          onChangePlayerColor={handleChangePlayerColor}
          onDeletePlayer={handleDeletePlayer}
          onChangeTargetScore={(val) =>
            setState((prev) => ({ ...prev, preferredTargetScore: val }))
          }
          onStartGame={handleStartGame}
          onResumeGame={() => setScreen('game')}
          onResetCurrentGame={handleResetCurrentGame}
          onOpenHistory={() => setShowHistory(true)}
          onToggleTheme={handleToggleTheme}
        />
      )}

      {/* Undo Deleted Player Toast */}
      {deletedPlayerUndo && (
        <div className="fixed right-4 bottom-24 left-4 z-50 mx-auto flex max-w-sm items-center justify-between rounded-2xl bg-slate-900 px-4 py-3 text-base text-white shadow-xl dark:bg-slate-800">
          <span>Removed {deletedPlayerUndo.player.name}</span>
          <button
            type="button"
            onClick={handleUndoDeletePlayer}
            className="font-bold text-teal-400 hover:text-teal-300"
          >
            Undo
          </button>
        </div>
      )}

      {/* Past Games Modal */}
      {showHistory && (
        <HistoryModal
          history={state.history}
          onClearHistory={() => setState((prev) => ({ ...prev, history: [] }))}
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  );
}
