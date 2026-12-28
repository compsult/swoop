import type {
  ActiveGame,
  AppState,
  CompletedGame,
  GamePlayer,
  RosterPlayer,
  RoundRecord,
} from '../types';
import { DEFAULT_TARGET_SCORE, PLAYER_COLORS } from './scoring';

export const STORAGE_KEY = 'swoop_scorekeeper_v1';

export interface SaveStateResult {
  ok: boolean;
  error?: string;
}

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asNonNegativeInt(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return fallback;
  return Math.floor(value);
}

function asTimestamp(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return fallback;
  return value;
}

function asTargetScore(value: unknown): number | null {
  if (value === null) return null;
  if (typeof value === 'number' && Number.isFinite(value) && value >= 1) {
    return Math.floor(value);
  }
  return DEFAULT_TARGET_SCORE;
}

function sanitizeColor(value: unknown, index: number): string {
  if (typeof value === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim())) {
    return value.trim();
  }
  return PLAYER_COLORS[index % PLAYER_COLORS.length];
}

function sanitizeRoster(raw: unknown): RosterPlayer[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: RosterPlayer[] = [];
  const now = Date.now();

  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!isRecord(item)) continue;
    const id = asNonEmptyString(item.id);
    const name = asNonEmptyString(item.name);
    if (!id || !name || seenIds.has(id)) continue;
    seenIds.add(id);

    result.push({
      id,
      name: name.slice(0, 24),
      color: sanitizeColor(item.color, result.length),
      gamesPlayed: asNonNegativeInt(item.gamesPlayed, 0),
      lastPlayedAt: asTimestamp(item.lastPlayedAt, now),
    });
  }

  return result;
}

function sanitizeActiveGame(raw: unknown): ActiveGame | null {
  if (!isRecord(raw)) return null;
  const id = asNonEmptyString(raw.id);
  if (!id || !Array.isArray(raw.players)) return null;

  const seenPlayerIds = new Set<string>();
  const players: GamePlayer[] = [];
  for (let i = 0; i < raw.players.length; i++) {
    const p = raw.players[i];
    if (!isRecord(p)) continue;
    const pid = asNonEmptyString(p.id);
    const pname = asNonEmptyString(p.name);
    if (!pid || !pname || seenPlayerIds.has(pid)) continue;
    seenPlayerIds.add(pid);

    players.push({
      id: pid,
      name: pname.slice(0, 24),
      color: sanitizeColor(p.color, players.length),
      seatIndex: asNonNegativeInt(p.seatIndex, players.length),
      startingScore: asNonNegativeInt(p.startingScore, 0),
    });
  }

  // A valid Swoop game requires at least 2 players
  if (players.length < 2) return null;

  const rounds: RoundRecord[] = [];
  const now = Date.now();
  if (Array.isArray(raw.rounds)) {
    const seenRoundIds = new Set<string>();
    for (let i = 0; i < raw.rounds.length; i++) {
      const r = raw.rounds[i];
      if (!isRecord(r)) continue;
      const rid = asNonEmptyString(r.id) ?? `round-${i + 1}`;
      if (seenRoundIds.has(rid)) continue;
      seenRoundIds.add(rid);

      const scores: Record<string, number> = {};
      if (isRecord(r.scores)) {
        for (const [playerId, score] of Object.entries(r.scores)) {
          if (typeof score === 'number' && Number.isFinite(score) && score >= 0) {
            scores[playerId] = Math.floor(score);
          }
        }
      }

      const wentOutIds = Array.isArray(r.wentOutIds)
        ? Array.from(new Set(r.wentOutIds.filter((x): x is string => typeof x === 'string')))
        : [];

      rounds.push({
        id: rid,
        roundNumber: rounds.length + 1,
        scores,
        wentOutIds,
        createdAt: asTimestamp(r.createdAt, now),
      });
    }
  }

  return {
    id,
    players,
    rounds,
    targetScore: asTargetScore(raw.targetScore),
    startedAt: asTimestamp(raw.startedAt, now),
    continuedPastTarget: Boolean(raw.continuedPastTarget),
    finished: Boolean(raw.finished),
  };
}

function sanitizeHistory(raw: unknown): CompletedGame[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: CompletedGame[] = [];
  const now = Date.now();

  for (let i = 0; i < raw.length && result.length < 30; i++) {
    const item = raw[i];
    if (!isRecord(item)) continue;
    const id = asNonEmptyString(item.id);
    if (!id || seenIds.has(id) || !Array.isArray(item.standings)) continue;

    const standings: CompletedGame['standings'] = [];
    for (let j = 0; j < item.standings.length; j++) {
      const s = item.standings[j];
      if (!isRecord(s)) continue;
      const playerId = asNonEmptyString(s.playerId);
      const name = asNonEmptyString(s.name);
      if (!playerId || !name) continue;
      standings.push({
        playerId,
        name: name.slice(0, 24),
        color: sanitizeColor(s.color, j),
        total: asNonNegativeInt(s.total, 0),
        rank: Math.max(1, asNonNegativeInt(s.rank, j + 1)),
      });
    }

    if (standings.length === 0) continue;
    seenIds.add(id);

    result.push({
      id,
      finishedAt: asTimestamp(item.finishedAt, now),
      targetScore: asTargetScore(item.targetScore),
      roundCount: asNonNegativeInt(item.roundCount, 0),
      standings,
    });
  }

  return result;
}

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed)) return createInitialState();

    const roster = sanitizeRoster(parsed.roster);
    const rosterIds = new Set(roster.map((p) => p.id));
    const selectedPlayerIds = Array.isArray(parsed.selectedPlayerIds)
      ? Array.from(
          new Set(
            parsed.selectedPlayerIds.filter(
              (id): id is string => typeof id === 'string' && rosterIds.has(id)
            )
          )
        )
      : [];

    const activeGame = sanitizeActiveGame(parsed.activeGame);
    const history = sanitizeHistory(parsed.history);
    const hasExistingActivity = roster.length > 0 || activeGame !== null || history.length > 0;

    return {
      version: 1,
      roster,
      selectedPlayerIds,
      preferredTargetScore: asTargetScore(parsed.preferredTargetScore),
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

export function saveAppState(state: AppState): SaveStateResult {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to save to browser storage.';
    return { ok: false, error: message };
  }
}

export function clearAppState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}
