import { describe, expect, it } from 'vitest';
import {
  calculatePlayerTotal,
  computeStandings,
  DEFAULT_TARGET_SCORE,
  getInitials,
  isTargetReached,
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
