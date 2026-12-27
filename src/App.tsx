import { useEffect, useState } from 'react';
import { HistoryModal } from './components/HistoryModal';
import { ScoreboardScreen } from './components/ScoreboardScreen';
import { SetupScreen } from './components/SetupScreen';
import {
  createCompletedGameRecord,
  createId,
  isTargetReached,
  pickNextColor,
} from './lib/scoring';
import { loadAppState, saveAppState } from './lib/storage';
import { useViewportProfile } from './lib/viewport';
import type { ActiveGame, AppState, GamePlayer, RosterPlayer } from './types';

type Screen = 'setup' | 'game';

export default function App() {
  useViewportProfile();
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [screen, setScreen] = useState<Screen>(() => (state.activeGame ? 'game' : 'setup'));
  const [showWelcome, setShowWelcome] = useState(
    () => !state.hasSeenWelcome && state.roster.length === 0 && !state.activeGame
  );
  const [showHistory, setShowHistory] = useState(false);
  const [deletedPlayerUndo, setDeletedPlayerUndo] = useState<{
    player: RosterPlayer;
    wasSelected: boolean;
  } | null>(null);

  // Mark welcome as seen after first site load so it never reappears on subsequent visits
  useEffect(() => {
    if (!state.hasSeenWelcome) {
      setState((prev) => (prev.hasSeenWelcome ? prev : { ...prev, hasSeenWelcome: true }));
    }
  }, [state.hasSeenWelcome]);

  // Persist every state change to localStorage
  useEffect(() => {
    saveAppState(state);
  }, [state]);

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
    const trimmed = rawName.trim();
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

  const handleRenamePlayer = (playerId: string, newName: string) => {
    setState((prev) => ({
      ...prev,
      roster: prev.roster.map((p) => (p.id === playerId ? { ...p, name: newName } : p)),
      activeGame: prev.activeGame
        ? {
            ...prev.activeGame,
            players: prev.activeGame.players.map((p) =>
              p.id === playerId ? { ...p, name: newName } : p
            ),
          }
        : null,
    }));
  };

  const handleChangePlayerColor = (playerId: string, color: string) => {
    setState((prev) => ({
      ...prev,
      roster: prev.roster.map((p) => (p.id === playerId ? { ...p, color } : p)),
      activeGame: prev.activeGame
        ? {
            ...prev.activeGame,
            players: prev.activeGame.players.map((p) =>
              p.id === playerId ? { ...p, color } : p
            ),
          }
        : null,
    }));
  };

  const handleDeletePlayer = (playerId: string) => {
    const target = state.roster.find((p) => p.id === playerId);
    if (!target) return;
    const wasSelected = state.selectedPlayerIds.includes(playerId);
    setDeletedPlayerUndo({ player: target, wasSelected });
    setState((prev) => ({
      ...prev,
      roster: prev.roster.filter((p) => p.id !== playerId),
      selectedPlayerIds: prev.selectedPlayerIds.filter((id) => id !== playerId),
    }));
  };

  const handleUndoDeletePlayer = () => {
    if (!deletedPlayerUndo) return;
    const { player, wasSelected } = deletedPlayerUndo;
    setState((prev) => ({
      ...prev,
      roster: [...prev.roster, player],
      selectedPlayerIds: wasSelected
        ? [...prev.selectedPlayerIds, player.id]
        : prev.selectedPlayerIds,
    }));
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

      let nextHistory = prev.history;
      if (isTargetReached(updatedGame) && !updatedGame.continuedPastTarget) {
        const record = createCompletedGameRecord(updatedGame);
        nextHistory = [record, ...prev.history.filter((h) => h.id !== record.id)].slice(0, 30);
      }

      return {
        ...prev,
        activeGame: updatedGame,
        history: nextHistory,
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

      const nextHistory = prev.history.some((h) => h.id === updatedGame.id)
        ? prev.history.map((h) =>
            h.id === updatedGame.id ? createCompletedGameRecord(updatedGame) : h
          )
        : prev.history;

      return {
        ...prev,
        activeGame: updatedGame,
        history: nextHistory,
      };
    });
  };

  const handleUndoLastRound = () => {
    setState((prev) => {
      if (!prev.activeGame || prev.activeGame.rounds.length === 0) return prev;
      return {
        ...prev,
        activeGame: {
          ...prev.activeGame,
          rounds: prev.activeGame.rounds.slice(0, -1),
          finished: false,
        },
      };
    });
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
      const record = createCompletedGameRecord(finishedGame);
      const nextHistory = [record, ...prev.history.filter((h) => h.id !== record.id)].slice(0, 30);
      return {
        ...prev,
        activeGame: finishedGame,
        history: nextHistory,
      };
    });
  };

  const handleUpdateTargetScore = (targetScore: number | null) => {
    setState((prev) => {
      if (!prev.activeGame) return prev;
      return {
        ...prev,
        preferredTargetScore: targetScore,
        activeGame: {
          ...prev.activeGame,
          targetScore,
          continuedPastTarget: false,
        },
      };
    });
  };

  const handleAddLatePlayer = (
    nameOrId: { rosterId?: string; newName?: string },
    startingScore: number
  ) => {
    setState((prev) => {
      if (!prev.activeGame) return prev;
      const now = Date.now();
      let roster = prev.roster;
      let targetRosterPlayer: RosterPlayer | undefined;

      if (nameOrId.rosterId) {
        targetRosterPlayer = roster.find((r) => r.id === nameOrId.rosterId);
      } else if (nameOrId.newName) {
        const trimmed = nameOrId.newName.trim();
        targetRosterPlayer = roster.find((r) => r.name.toLowerCase() === trimmed.toLowerCase());
        if (!targetRosterPlayer) {
          targetRosterPlayer = {
            id: createId(),
            name: trimmed,
            color: pickNextColor(roster.map((r) => r.color)),
            gamesPlayed: 1,
            lastPlayedAt: now,
          };
          roster = [...roster, targetRosterPlayer];
        }
      }

      if (!targetRosterPlayer) return prev;
      if (prev.activeGame.players.some((p) => p.id === targetRosterPlayer!.id)) return prev;

      const nextSeat =
        prev.activeGame.players.reduce((m, p) => Math.max(m, p.seatIndex), -1) + 1;

      const addedGamePlayer: GamePlayer = {
        id: targetRosterPlayer.id,
        name: targetRosterPlayer.name,
        color: targetRosterPlayer.color,
        seatIndex: nextSeat,
        startingScore,
      };

      return {
        ...prev,
        roster: roster.map((r) =>
          r.id === targetRosterPlayer!.id
            ? { ...r, lastPlayedAt: now, gamesPlayed: Math.max(1, r.gamesPlayed) }
            : r
        ),
        activeGame: {
          ...prev.activeGame,
          players: [...prev.activeGame.players, addedGamePlayer],
        },
      };
    });
  };

  const handleRemovePlayerFromGame = (playerId: string) => {
    setState((prev) => {
      if (!prev.activeGame || prev.activeGame.players.length <= 2) return prev;
      const remaining = prev.activeGame.players
        .filter((p) => p.id !== playerId)
        .sort((a, b) => a.seatIndex - b.seatIndex)
        .map((p, idx) => ({ ...p, seatIndex: idx }));

      return {
        ...prev,
        activeGame: {
          ...prev.activeGame,
          players: remaining,
        },
      };
    });
  };

  return (
    <div className="min-h-svh bg-stone-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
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
