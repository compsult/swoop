import type { AppState } from '../types';
import { DEFAULT_TARGET_SCORE } from './scoring';

const STORAGE_KEY = 'swoop_scorekeeper_v1';

export function createInitialState(): AppState {
  return {
    version: 1,
    roster: [],
    selectedPlayerIds: [],
    preferredTargetScore: DEFAULT_TARGET_SCORE,
    activeGame: null,
    history: [],
    theme: 'system',
    hasSeenWelcome: false,
  };
}

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || typeof parsed !== 'object') return createInitialState();

    const base = createInitialState();
    const roster = Array.isArray(parsed.roster) ? parsed.roster : base.roster;
    const activeGame =
      parsed.activeGame && typeof parsed.activeGame === 'object' ? parsed.activeGame : null;
    const history = Array.isArray(parsed.history) ? parsed.history.slice(0, 30) : [];
    const hasExistingActivity = roster.length > 0 || activeGame !== null || history.length > 0;

    return {
      version: 1,
      roster,
      selectedPlayerIds: Array.isArray(parsed.selectedPlayerIds)
        ? parsed.selectedPlayerIds
        : base.selectedPlayerIds,
      preferredTargetScore:
        parsed.preferredTargetScore === null ||
        (typeof parsed.preferredTargetScore === 'number' && parsed.preferredTargetScore > 0)
          ? parsed.preferredTargetScore
          : DEFAULT_TARGET_SCORE,
      activeGame,
      history,
      theme:
        parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system'
          ? parsed.theme
          : 'system',
      hasSeenWelcome:
        typeof parsed.hasSeenWelcome === 'boolean' ? parsed.hasSeenWelcome : hasExistingActivity,
    };
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}
