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
});
