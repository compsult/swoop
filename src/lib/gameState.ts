import {
  createCompletedGameRecord,
  createId,
  isTargetReached,
  pickNextColor,
} from './scoring';
import type { ActiveGame, AppState, CompletedGame, GamePlayer, RosterPlayer } from '../types';

const MAX_HISTORY_ENTRIES = 30;

export interface DeletedPlayerUndo {
  player: RosterPlayer;
  wasSelected: boolean;
  selectedIndex: number;
}

export interface RenamePlayerResult {
  ok: boolean;
  error?: string;
}

/**
 * Keeps `history` consistent with an `ActiveGame`:
 * - Upserts a CompletedGame record if the game has rounds AND (`finished` or target reached without continuing).
 * - Removes any stale record for `game.id` if the game is no longer completed (e.g. after Undo Round or raising targetScore).
 * - If `onlyUpdateExisting` is true, updates an existing record in-place without inserting a new one.
 */
export function syncHistoryWithGame(
  history: CompletedGame[],
  game: ActiveGame,
  options?: { onlyUpdateExisting?: boolean }
): CompletedGame[] {
  const hasRounds = game.rounds.length > 0;
  const isCompleted =
    hasRounds && (game.finished || (isTargetReached(game) && !game.continuedPastTarget));
  const existingIdx = history.findIndex((h) => h.id === game.id);

  if (options?.onlyUpdateExisting) {
    if (existingIdx === -1) return history;
    if (!hasRounds) {
      return history.filter((h) => h.id !== game.id);
    }
    const updated = createCompletedGameRecord(game);
    return history.map((h) => (h.id === game.id ? updated : h));
  }

  if (isCompleted) {
    const record = createCompletedGameRecord(game);
    return [record, ...history.filter((h) => h.id !== game.id)].slice(0, MAX_HISTORY_ENTRIES);
  }

  if (existingIdx !== -1 && !game.continuedPastTarget) {
    return history.filter((h) => h.id !== game.id);
  }

  return history;
}

export function renamePlayerInState(
  state: AppState,
  playerId: string,
  rawName: string
): { state: AppState; result: RenamePlayerResult } {
  const trimmed = rawName.trim().slice(0, 24);
  if (!trimmed) {
    return { state, result: { ok: false, error: 'Name cannot be empty.' } };
  }

  const duplicate = state.roster.find(
    (p) => p.id !== playerId && p.name.toLowerCase() === trimmed.toLowerCase()
  );
  if (duplicate) {
    return {
      state,
      result: { ok: false, error: `"${duplicate.name}" is already in your roster.` },
    };
  }

  const nextActiveGame = state.activeGame
    ? {
        ...state.activeGame,
        players: state.activeGame.players.map((p) =>
          p.id === playerId ? { ...p, name: trimmed } : p
        ),
      }
    : null;

  const nextHistory = nextActiveGame
    ? syncHistoryWithGame(state.history, nextActiveGame, { onlyUpdateExisting: true })
    : state.history;

  return {
    state: {
      ...state,
      roster: state.roster.map((p) => (p.id === playerId ? { ...p, name: trimmed } : p)),
      activeGame: nextActiveGame,
      history: nextHistory,
    },
    result: { ok: true },
  };
}

export function changePlayerColorInState(
  state: AppState,
  playerId: string,
  color: string
): AppState {
  const nextActiveGame = state.activeGame
    ? {
        ...state.activeGame,
        players: state.activeGame.players.map((p) =>
          p.id === playerId ? { ...p, color } : p
        ),
      }
    : null;

  const nextHistory = nextActiveGame
    ? syncHistoryWithGame(state.history, nextActiveGame, { onlyUpdateExisting: true })
    : state.history;

  return {
    ...state,
    roster: state.roster.map((p) => (p.id === playerId ? { ...p, color } : p)),
    activeGame: nextActiveGame,
    history: nextHistory,
  };
}

export function restoreDeletedPlayerInState(
  state: AppState,
  undo: DeletedPlayerUndo
): AppState {
  const { player, wasSelected, selectedIndex } = undo;

  // Avoid creating duplicate IDs or duplicate case-insensitive names if re-added before undo
  const existingById = state.roster.find((p) => p.id === player.id);
  const existingByName = state.roster.find(
    (p) => p.name.toLowerCase() === player.name.toLowerCase()
  );
  if (existingById || existingByName) {
    const targetId = (existingById ?? existingByName)!.id;
    if (!wasSelected || state.selectedPlayerIds.includes(targetId)) {
      return state;
    }
    const nextSelected = [...state.selectedPlayerIds];
    const insertAt = Math.min(Math.max(0, selectedIndex), nextSelected.length);
    nextSelected.splice(insertAt, 0, targetId);
    return { ...state, selectedPlayerIds: nextSelected };
  }

  let nextSelected = state.selectedPlayerIds;
  if (wasSelected && !nextSelected.includes(player.id)) {
    nextSelected = [...nextSelected];
    const insertAt = Math.min(Math.max(0, selectedIndex), nextSelected.length);
    nextSelected.splice(insertAt, 0, player.id);
  }

  return {
    ...state,
    roster: [...state.roster, player],
    selectedPlayerIds: nextSelected,
  };
}

export function undoLastRoundInState(state: AppState): AppState {
  if (!state.activeGame || state.activeGame.rounds.length === 0) return state;

  const updatedGame: ActiveGame = {
    ...state.activeGame,
    rounds: state.activeGame.rounds.slice(0, -1),
    finished: false,
  };

  return {
    ...state,
    activeGame: updatedGame,
    history: syncHistoryWithGame(state.history, updatedGame),
  };
}

export function updateTargetScoreInState(
  state: AppState,
  targetScore: number | null
): AppState {
  if (!state.activeGame) return state;
  if (targetScore !== null && (!Number.isFinite(targetScore) || targetScore < 10)) {
    return state;
  }

  const normalized = targetScore === null ? null : Math.floor(targetScore);
  const updatedGame: ActiveGame = {
    ...state.activeGame,
    targetScore: normalized,
    continuedPastTarget: false,
  };

  return {
    ...state,
    preferredTargetScore: normalized,
    activeGame: updatedGame,
    history: syncHistoryWithGame(state.history, updatedGame),
  };
}

export function addLatePlayerInState(
  state: AppState,
  nameOrId: { rosterId?: string; newName?: string },
  startingScore: number
): AppState {
  if (!state.activeGame) return state;
  const now = Date.now();
  const safeStart = Math.max(0, Math.floor(Number.isFinite(startingScore) ? startingScore : 0));

  let roster = state.roster;
  let targetRosterPlayer: RosterPlayer | undefined;
  let createdNew = false;

  if (nameOrId.rosterId) {
    targetRosterPlayer = roster.find((r) => r.id === nameOrId.rosterId);
  } else if (nameOrId.newName) {
    const trimmed = nameOrId.newName.trim().slice(0, 24);
    if (!trimmed) return state;
    targetRosterPlayer = roster.find((r) => r.name.toLowerCase() === trimmed.toLowerCase());
    if (!targetRosterPlayer) {
      createdNew = true;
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

  if (!targetRosterPlayer) return state;
  if (state.activeGame.players.some((p) => p.id === targetRosterPlayer!.id)) return state;

  const nextSeat =
    state.activeGame.players.reduce((m, p) => Math.max(m, p.seatIndex), -1) + 1;

  const addedGamePlayer: GamePlayer = {
    id: targetRosterPlayer.id,
    name: targetRosterPlayer.name,
    color: targetRosterPlayer.color,
    seatIndex: nextSeat,
    startingScore: safeStart,
  };

  const updatedGame: ActiveGame = {
    ...state.activeGame,
    players: [...state.activeGame.players, addedGamePlayer],
  };

  const nextRoster = createdNew
    ? roster
    : roster.map((r) =>
        r.id === targetRosterPlayer!.id
          ? { ...r, lastPlayedAt: now, gamesPlayed: r.gamesPlayed + 1 }
          : r
      );

  return {
    ...state,
    roster: nextRoster,
    activeGame: updatedGame,
    history: syncHistoryWithGame(state.history, updatedGame, { onlyUpdateExisting: true }),
  };
}

export function removePlayerFromGameInState(state: AppState, playerId: string): AppState {
  if (!state.activeGame || state.activeGame.players.length <= 2) return state;
  const remaining = state.activeGame.players
    .filter((p) => p.id !== playerId)
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((p, idx) => ({ ...p, seatIndex: idx }));

  if (remaining.length === state.activeGame.players.length) return state;

  const updatedGame: ActiveGame = {
    ...state.activeGame,
    players: remaining,
  };

  return {
    ...state,
    activeGame: updatedGame,
    history: syncHistoryWithGame(state.history, updatedGame, { onlyUpdateExisting: true }),
  };
}
