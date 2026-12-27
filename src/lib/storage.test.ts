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

  it('returns default state with 300 target score when empty', () => {
    const loaded = loadAppState();
    expect(loaded.preferredTargetScore).toBe(DEFAULT_TARGET_SCORE);
    expect(loaded.roster).toEqual([]);
    expect(loaded.activeGame).toBeNull();
  });

  it('persists and reloads saved player roster and active selection', () => {
    const state = createInitialState();
    state.roster = [
      { id: '1', name: 'Alex', color: '#0d9488', gamesPlayed: 2, lastPlayedAt: 100 },
      { id: '2', name: 'Sam', color: '#2563eb', gamesPlayed: 2, lastPlayedAt: 100 },
    ];
    state.selectedPlayerIds = ['1', '2'];

    saveAppState(state);
    const reloaded = loadAppState();
    expect(reloaded.roster).toHaveLength(2);
    expect(reloaded.roster[0].name).toBe('Alex');
    expect(reloaded.selectedPlayerIds).toEqual(['1', '2']);
  });

  it('recovers safely from corrupted JSON in storage', () => {
    window.localStorage.setItem('swoop_scorekeeper_v1', '{not-valid-json');
    const loaded = loadAppState();
    expect(loaded.version).toBe(1);
    expect(loaded.preferredTargetScore).toBe(300);
  });
});
