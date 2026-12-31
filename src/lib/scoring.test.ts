import { describe, expect, it } from 'vitest';
import {
  calculatePlayerTotal,
  computeStandings,
  DEFAULT_TARGET_SCORE,
  getInitials,
  isTargetReached,
  resolveRoundDraft,
} from './scoring';
import type { ActiveGame } from '../types';

function makeGame(overrides?: Partial<ActiveGame>): ActiveGame {
  return {
    id: 'game-1',
    targetScore: DEFAULT_TARGET_SCORE,
    startedAt: 1000,
    continuedPastTarget: false,
    finished: false,
    players: [
      { id: 'p1', name: 'Alex', color: '#0d9488', seatIndex: 0, startingScore: 0 },
      { id: 'p2', name: 'Sam', color: '#2563eb', seatIndex: 1, startingScore: 0 },
      { id: 'p3', name: 'Jordan', color: '#d97706', seatIndex: 2, startingScore: 0 },
    ],
    rounds: [],
    ...overrides,
  };
}

describe('Swoop scoring engine', () => {
  it('defaults target score to 300', () => {
    expect(DEFAULT_TARGET_SCORE).toBe(300);
  });

  it('computes running totals and lowest-score-wins competition rankings with ties', () => {
    const game = makeGame({
      rounds: [
        {
          id: 'r1',
          roundNumber: 1,
          scores: { p1: 25, p2: 0, p3: 65 },
          wentOutIds: ['p2'],
          createdAt: 1001,
        },
        {
          id: 'r2',
          roundNumber: 2,
          scores: { p1: 0, p2: 25, p3: 50 },
          wentOutIds: ['p1'],
          createdAt: 1002,
        },
      ],
    });

    const standings = computeStandings(game);
    expect(standings.map((s) => [s.player.name, s.total, s.rank, s.isLeader])).toEqual([
      ['Alex', 25, 1, true],
      ['Sam', 25, 1, true],
      ['Jordan', 115, 3, false],
    ]);
    expect(standings[0].lastRoundWentOut).toBe(true);
    expect(standings[1].lastRoundScore).toBe(25);
  });

  it('detects when any player reaches or exceeds the 300 target score', () => {
    const under = makeGame({
      rounds: [
        {
          id: 'r1',
          roundNumber: 1,
          scores: { p1: 100, p2: 150, p3: 295 },
          wentOutIds: [],
          createdAt: 1001,
        },
      ],
    });
    expect(isTargetReached(under)).toBe(false);

    const reached = makeGame({
      rounds: [
        ...under.rounds,
        {
          id: 'r2',
          roundNumber: 2,
          scores: { p1: 0, p2: 20, p3: 5 },
          wentOutIds: ['p1'],
          createdAt: 1002,
        },
      ],
    });
    expect(isTargetReached(reached)).toBe(true);
    const standings = computeStandings(reached);
    expect(standings.find((s) => s.player.id === 'p3')?.isBusted).toBe(true);
    expect(standings[0].player.name).toBe('Alex');
  });

  it('supports startingScore for late-joining players', () => {
    const game = makeGame({
      players: [
        { id: 'p1', name: 'Alex', color: '#0d9488', seatIndex: 0, startingScore: 0 },
        { id: 'p4', name: 'Casey', color: '#e11d48', seatIndex: 1, startingScore: 75 },
      ],
      rounds: [
        {
          id: 'r1',
          roundNumber: 1,
          scores: { p1: 20 },
          wentOutIds: [],
          createdAt: 1001,
        },
        {
          id: 'r2',
          roundNumber: 2,
          scores: { p1: 0, p4: 15 },
          wentOutIds: ['p1'],
          createdAt: 1002,
        },
      ],
    });

    expect(calculatePlayerTotal(game, 'p1')).toBe(20);
    expect(calculatePlayerTotal(game, 'p4')).toBe(90);
  });

  it('generates clean initials', () => {
    expect(getInitials('Alex')).toBe('AL');
    expect(getInitials('Sam Rivera')).toBe('SR');
    expect(getInitials('  ')).toBe('?');
  });
});

describe('inline round draft resolution', () => {
  const fourPlayers = ['p1', 'p2', 'p3', 'p4'];

  it('requires scores until at most one player remains', () => {
    const empty = resolveRoundDraft(fourPlayers, {});
    expect(empty.canSave).toBe(false);
    expect(empty.assumedWinnerId).toBeNull();
    expect(empty.remainingPlayerIds).toEqual(fourPlayers);

    const partial = resolveRoundDraft(fourPlayers, { p1: '35', p2: '50' });
    expect(partial.canSave).toBe(false);
    expect(partial.assumedWinnerId).toBeNull();
    expect(partial.remainingPlayerIds).toEqual(['p3', 'p4']);
  });

  it('assumes the single remaining unentered player is the winner (0 pts)', () => {
    const resolved = resolveRoundDraft(fourPlayers, { p1: '35', p2: '50', p4: '20' });
    expect(resolved.canSave).toBe(true);
    expect(resolved.assumedWinnerId).toBe('p3');
    expect(resolved.remainingPlayerIds).toEqual([]);
    expect(resolved.resolvedScores).toEqual({ p1: 35, p2: 50, p3: 0, p4: 20 });
    expect(resolved.wentOutIds).toEqual(['p3']);
  });

  it('does not assume a second winner if another player explicitly entered 0', () => {
    const resolved = resolveRoundDraft(fourPlayers, { p1: '0', p2: '50', p4: '20' });
    expect(resolved.canSave).toBe(false);
    expect(resolved.assumedWinnerId).toBeNull();
    expect(resolved.remainingPlayerIds).toEqual(['p3']);
  });

  it('supports 2-player games with assumed winner and explicit 0', () => {
    const assumed = resolveRoundDraft(['p1', 'p2'], { p1: '45' });
    expect(assumed.canSave).toBe(true);
    expect(assumed.assumedWinnerId).toBe('p2');
    expect(assumed.resolvedScores).toEqual({ p1: 45, p2: 0 });
    expect(assumed.wentOutIds).toEqual(['p2']);

    const explicitZero = resolveRoundDraft(['p1', 'p2'], { p1: '0' });
    expect(explicitZero.canSave).toBe(false);
    expect(explicitZero.assumedWinnerId).toBeNull();
    expect(explicitZero.remainingPlayerIds).toEqual(['p2']);
  });

  it('allows overriding all scores explicitly (with or without a 0)', () => {
    const withZero = resolveRoundDraft(fourPlayers, {
      p1: '0',
      p2: '35',
      p3: '65',
      p4: '20',
    });
    expect(withZero.canSave).toBe(true);
    expect(withZero.assumedWinnerId).toBeNull();
    expect(withZero.wentOutIds).toEqual(['p1']);

    const noZero = resolveRoundDraft(fourPlayers, {
      p1: '10',
      p2: '35',
      p3: '65',
      p4: '20',
    });
    expect(noZero.canSave).toBe(true);
    expect(noZero.assumedWinnerId).toBeNull();
    expect(noZero.wentOutIds).toEqual([]);
    expect(noZero.resolvedScores).toEqual({ p1: 10, p2: 35, p3: 65, p4: 20 });
  });
});
