import { beforeEach, describe, expect, it } from 'vitest';
import { createInitialState, loadAppState, saveAppState } from './storage';
import { DEFAULT_TARGET_SCORE } from './scoring';

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.has(key) ? this.data.get(key)! : null;
  }
  key(index: number) {
    return Array.from(this.data.keys())[index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

describe('localStorage persistence', () => {
  beforeEach(() => {
    const store = new MemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: store },
      configurable: true,
    });
  });

  it('returns default state with 300 target score and unseen welcome when empty', () => {
    const loaded = loadAppState();
    expect(loaded.preferredTargetScore).toBe(DEFAULT_TARGET_SCORE);
    expect(loaded.roster).toEqual([]);
    expect(loaded.activeGame).toBeNull();
    expect(loaded.hasSeenWelcome).toBe(false);
  });

  it('persists and reloads saved player roster, selection, and welcome flag', () => {
    const state = createInitialState();
    state.roster = [
      { id: '1', name: 'Alex', color: '#0d9488', gamesPlayed: 2, lastPlayedAt: 100 },
      { id: '2', name: 'Sam', color: '#2563eb', gamesPlayed: 2, lastPlayedAt: 100 },
    ];
    state.selectedPlayerIds = ['1', '2'];
    state.hasSeenWelcome = true;

    saveAppState(state);
    const reloaded = loadAppState();
    expect(reloaded.roster).toHaveLength(2);
    expect(reloaded.roster[0].name).toBe('Alex');
    expect(reloaded.selectedPlayerIds).toEqual(['1', '2']);
    expect(reloaded.hasSeenWelcome).toBe(true);
  });

  it('marks legacy saved state with existing players as having seen welcome', () => {
    window.localStorage.setItem(
      'swoop_scorekeeper_v1',
      JSON.stringify({
        version: 1,
        roster: [{ id: '1', name: 'Alex', color: '#0d9488', gamesPlayed: 1, lastPlayedAt: 100 }],
        selectedPlayerIds: ['1'],
        preferredTargetScore: 300,
        activeGame: null,
        history: [],
        theme: 'system',
      })
    );
    const loaded = loadAppState();
    expect(loaded.hasSeenWelcome).toBe(true);
  });

  it('recovers safely from corrupted JSON in storage', () => {
    window.localStorage.setItem('swoop_scorekeeper_v1', '{not-valid-json');
    const loaded = loadAppState();
    expect(loaded.version).toBe(1);
    expect(loaded.preferredTargetScore).toBe(300);
    expect(loaded.hasSeenWelcome).toBe(false);
  });

  it('sanitizes malformed activeGame, roster, history, and selectedPlayerIds', () => {
    window.localStorage.setItem(
      'swoop_scorekeeper_v1',
      JSON.stringify({
        version: 1,
        roster: [
          { id: 'p1', name: 'Alex', color: 'not-a-hex', gamesPlayed: -5, lastPlayedAt: 'bad' },
          { id: 'p1', name: 'Duplicate ID' },
          { id: '', name: 'Missing ID' },
          null,
        ],
        selectedPlayerIds: ['p1', 'non-existent', 'p1', 123],
        preferredTargetScore: -50,
        activeGame: { id: 'broken-game', players: [{ id: 'p1', name: 'Only One' }] },
        history: [{ id: 'bad-history', standings: 'oops' }],
        theme: 'neon',
      })
    );

    const loaded = loadAppState();
    expect(loaded.roster).toHaveLength(1);
    expect(loaded.roster[0].id).toBe('p1');
    expect(loaded.roster[0].color).toMatch(/^#/);
    expect(loaded.roster[0].gamesPlayed).toBe(0);
    expect(loaded.selectedPlayerIds).toEqual(['p1']);
    expect(loaded.preferredTargetScore).toBe(DEFAULT_TARGET_SCORE);
    // Corrupt 1-player activeGame is dropped cleanly instead of crashing UI
    expect(loaded.activeGame).toBeNull();
    expect(loaded.history).toEqual([]);
    expect(loaded.theme).toBe('system');
  });

  it('sanitizes round scores and wentOutIds inside a valid activeGame', () => {
    window.localStorage.setItem(
      'swoop_scorekeeper_v1',
      JSON.stringify({
        version: 1,
        roster: [],
        selectedPlayerIds: [],
        preferredTargetScore: null,
        activeGame: {
          id: 'g1',
          targetScore: 300,
          startedAt: 1000,
          continuedPastTarget: false,
          finished: false,
          players: [
            { id: 'p1', name: 'Alex', color: '#0d9488', seatIndex: 0, startingScore: 0 },
            { id: 'p2', name: 'Sam', color: '#2563eb', seatIndex: 1, startingScore: -10 },
          ],
          rounds: [
            {
              id: 'r1',
              roundNumber: 99,
              scores: { p1: 15, p2: -5, p3: 'bad' },
              wentOutIds: ['p1', 'p1', 42],
              createdAt: 1001,
            },
          ],
        },
        history: [],
        theme: 'dark',
      })
    );

    const loaded = loadAppState();
    expect(loaded.preferredTargetScore).toBeNull();
    expect(loaded.activeGame).not.toBeNull();
    expect(loaded.activeGame!.players[1].startingScore).toBe(0);
    expect(loaded.activeGame!.rounds[0].roundNumber).toBe(1);
    expect(loaded.activeGame!.rounds[0].scores).toEqual({ p1: 15 });
    expect(loaded.activeGame!.rounds[0].wentOutIds).toEqual(['p1']);
  });

  it('reports storage write failures instead of failing silently', () => {
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: {
          getItem: () => null,
          setItem: () => {
            throw new Error('QuotaExceededError');
          },
          removeItem: () => {},
        },
      },
      configurable: true,
    });

    const result = saveAppState(createInitialState());
    expect(result.ok).toBe(false);
    expect(result.error).toContain('QuotaExceededError');
  });
});
