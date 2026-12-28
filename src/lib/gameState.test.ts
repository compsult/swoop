import { describe, expect, it } from 'vitest';
import {
  addLatePlayerInState,
  removePlayerFromGameInState,
  renamePlayerInState,
  restoreDeletedPlayerInState,
  syncHistoryWithGame,
  undoLastRoundInState,
  updateTargetScoreInState,
} from './gameState';
import { createInitialState } from './storage';
import type { ActiveGame, AppState } from '../types';

function makeStateWithGame(gameOverrides?: Partial<ActiveGame>): AppState {
  const base = createInitialState();
  const game: ActiveGame = {
    id: 'game-1',
    targetScore: 300,
    startedAt: 1000,
    continuedPastTarget: false,
    finished: false,
    players: [
      { id: 'p1', name: 'Alex', color: '#0d9488', seatIndex: 0, startingScore: 0 },
      { id: 'p2', name: 'Sam', color: '#2563eb', seatIndex: 1, startingScore: 0 },
      { id: 'p3', name: 'Jordan', color: '#d97706', seatIndex: 2, startingScore: 0 },
    ],
    rounds: [
      {
        id: 'r1',
        roundNumber: 1,
        scores: { p1: 100, p2: 120, p3: 260 },
        wentOutIds: [],
        createdAt: 1001,
      },
    ],
    ...gameOverrides,
  };

  return {
    ...base,
    roster: [
      { id: 'p1', name: 'Alex', color: '#0d9488', gamesPlayed: 2, lastPlayedAt: 1000 },
      { id: 'p2', name: 'Sam', color: '#2563eb', gamesPlayed: 2, lastPlayedAt: 1000 },
      { id: 'p3', name: 'Jordan', color: '#d97706', gamesPlayed: 2, lastPlayedAt: 1000 },
      { id: 'p4', name: 'Casey', color: '#e11d48', gamesPlayed: 3, lastPlayedAt: 900 },
    ],
    selectedPlayerIds: ['p1', 'p2', 'p3'],
    activeGame: game,
  };
}

describe('game state & history integrity', () => {
  it('removes stale history entry when undoing the round that reached target', () => {
    const state = makeStateWithGame({
      rounds: [
        {
          id: 'r1',
          roundNumber: 1,
          scores: { p1: 100, p2: 120, p3: 260 },
          wentOutIds: [],
          createdAt: 1001,
        },
        {
          id: 'r2',
          roundNumber: 2,
          scores: { p1: 0, p2: 15, p3: 50 },
          wentOutIds: ['p1'],
          createdAt: 1002,
        },
      ],
    });
    state.history = syncHistoryWithGame([], state.activeGame!);
    expect(state.history).toHaveLength(1);
    expect(state.history[0].roundCount).toBe(2);

    const afterUndo = undoLastRoundInState(state);
    expect(afterUndo.activeGame!.rounds).toHaveLength(1);
    expect(afterUndo.history).toHaveLength(0);
  });

  it('adds and removes history entries when target score crosses threshold', () => {
    const state = makeStateWithGame(); // max score is 260, target 300
    expect(state.history).toHaveLength(0);

    // Lowering target to 250 causes target to be reached -> recorded in history
    const lowered = updateTargetScoreInState(state, 250);
    expect(lowered.activeGame!.targetScore).toBe(250);
    expect(lowered.history).toHaveLength(1);
    expect(lowered.history[0].targetScore).toBe(250);

    // Raising target to 500 or Unlimited removes the premature history entry
    const unlimited = updateTargetScoreInState(lowered, null);
    expect(unlimited.activeGame!.targetScore).toBeNull();
    expect(unlimited.history).toHaveLength(0);

    // Rejects invalid target scores < 10
    const invalid = updateTargetScoreInState(state, 5);
    expect(invalid.activeGame!.targetScore).toBe(300);
  });

  it('prevents duplicate names on rename and syncs activeGame and history', () => {
    const state = makeStateWithGame({ finished: true });
    state.history = syncHistoryWithGame([], state.activeGame!);

    const dup = renamePlayerInState(state, 'p1', '  sam  ');
    expect(dup.result.ok).toBe(false);
    expect(dup.state.roster[0].name).toBe('Alex');

    const empty = renamePlayerInState(state, 'p1', '   ');
    expect(empty.result.ok).toBe(false);

    const ok = renamePlayerInState(state, 'p1', '  Lexi  ');
    expect(ok.result.ok).toBe(true);
    expect(ok.state.roster[0].name).toBe('Lexi');
    expect(ok.state.activeGame!.players[0].name).toBe('Lexi');
    expect(ok.state.history[0].standings.some((s) => s.name === 'Lexi')).toBe(true);
  });

  it('increments gamesPlayed for existing roster players joining late', () => {
    const state = makeStateWithGame();
    const next = addLatePlayerInState(state, { rosterId: 'p4' }, 260);
    const caseyRoster = next.roster.find((p) => p.id === 'p4');
    const caseyGame = next.activeGame!.players.find((p) => p.id === 'p4');

    expect(caseyRoster?.gamesPlayed).toBe(4);
    expect(caseyGame?.startingScore).toBe(260);
    expect(caseyGame?.seatIndex).toBe(3);
  });

  it('restores a deleted player to their original seating index without duplicating', () => {
    const state = makeStateWithGame();
    const deleted = state.roster[1]; // Sam, index 1 in selectedPlayerIds
    const afterDelete: AppState = {
      ...state,
      roster: state.roster.filter((p) => p.id !== deleted.id),
      selectedPlayerIds: state.selectedPlayerIds.filter((id) => id !== deleted.id),
    };

    const restored = restoreDeletedPlayerInState(afterDelete, {
      player: deleted,
      wasSelected: true,
      selectedIndex: 1,
    });
    expect(restored.selectedPlayerIds).toEqual(['p1', 'p2', 'p3']);

    // Restoring again if already present does not duplicate
    const restoredAgain = restoreDeletedPlayerInState(restored, {
      player: deleted,
      wasSelected: true,
      selectedIndex: 1,
    });
    expect(restoredAgain.roster.filter((p) => p.id === 'p2')).toHaveLength(1);
    expect(restoredAgain.selectedPlayerIds).toEqual(['p1', 'p2', 'p3']);
  });

  it('syncs history when removing a player from a recorded game', () => {
    const state = makeStateWithGame({ finished: true });
    state.history = syncHistoryWithGame([], state.activeGame!);
    expect(state.history[0].standings).toHaveLength(3);

    const next = removePlayerFromGameInState(state, 'p3');
    expect(next.activeGame!.players).toHaveLength(2);
    expect(next.history[0].standings).toHaveLength(2);
  });
});
