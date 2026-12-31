import type { ActiveGame, CompletedGame, PlayerStanding } from '../types';

export const DEFAULT_TARGET_SCORE = 300;

export const SWOOP_CARDS = [
  { value: 5, label: '+5', subtitle: 'A – 9', badge: '5 pts' },
  { value: 10, label: '+10', subtitle: 'J, Q, K', badge: '10 pts' },
  { value: 50, label: '+50', subtitle: '10 / Joker', badge: '50 pts' },
] as const;

export const PLAYER_COLORS = [
  '#0d9488', // teal
  '#2563eb', // blue
  '#d97706', // amber
  '#e11d48', // rose
  '#7c3aed', // violet
  '#059669', // emerald
  '#ea580c', // orange
  '#0284c7', // sky
  '#c026d3', // fuchsia
  '#4f46e5', // indigo
] as const;

export function pickNextColor(existingColors: string[]): string {
  const counts = new Map<string, number>();
  for (const c of PLAYER_COLORS) counts.set(c, 0);
  for (const c of existingColors) {
    if (counts.has(c)) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  let best: string = PLAYER_COLORS[0];
  let bestCount = Infinity;
  for (const c of PLAYER_COLORS) {
    const count = counts.get(c) ?? 0;
    if (count < bestCount) {
      bestCount = count;
      best = c;
    }
  }
  return best;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num) || full.length !== 6) {
    return `rgba(13, 148, 136, ${alpha})`;
  }
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function calculatePlayerTotal(game: ActiveGame, playerId: string): number {
  const player = game.players.find((p) => p.id === playerId);
  const start = player?.startingScore ?? 0;
  let sum = start;
  for (const round of game.rounds) {
    const score = round.scores[playerId];
    if (typeof score === 'number' && !Number.isNaN(score)) {
      sum += score;
    }
  }
  return sum;
}

export function computeStandings(game: ActiveGame): PlayerStanding[] {
  const lastRound = game.rounds.length > 0 ? game.rounds[game.rounds.length - 1] : null;

  const entries = game.players.map((player) => {
    const total = calculatePlayerTotal(game, player.id);
    const lastScoreRaw = lastRound?.scores[player.id];
    const lastRoundScore = typeof lastScoreRaw === 'number' ? lastScoreRaw : null;
    const lastRoundWentOut = Boolean(lastRound?.wentOutIds.includes(player.id));
    const isBusted = game.targetScore !== null && total >= game.targetScore;
    const progressPct =
      game.targetScore !== null && game.targetScore > 0
        ? Math.min(100, Math.round((total / game.targetScore) * 100))
        : 0;

    return {
      player,
      total,
      rank: 1,
      isLeader: false,
      isBusted,
      lastRoundScore,
      lastRoundWentOut,
      progressPct,
    };
  });

  // Sort lowest total first; break ties by seating order
  entries.sort((a, b) => {
    if (a.total !== b.total) return a.total - b.total;
    return a.player.seatIndex - b.player.seatIndex;
  });

  // Standard competition ranking (1, 1, 3)
  let currentRank = 1;
  for (let i = 0; i < entries.length; i++) {
    if (i > 0 && entries[i].total > entries[i - 1].total) {
      currentRank = i + 1;
    }
    entries[i].rank = currentRank;
    entries[i].isLeader = currentRank === 1 && game.rounds.length > 0;
  }

  return entries;
}

export function isTargetReached(game: ActiveGame): boolean {
  if (game.targetScore === null || game.rounds.length === 0) return false;
  return game.players.some((p) => calculatePlayerTotal(game, p.id) >= game.targetScore!);
}

export interface ResolvedRoundDraft {
  /** Single remaining player assumed to have won the round (0 pts), if applicable */
  assumedWinnerId: string | null;
  /** Players who still need a score entered before the round can be saved */
  remainingPlayerIds: string[];
  /** True when the round has enough scores to save */
  canSave: boolean;
  /** Effective scores for all entered players plus any assumed winner */
  resolvedScores: Record<string, number>;
  /** Player IDs with 0 pts (explicit 0 or assumed winner) */
  wentOutIds: string[];
}

/**
 * Resolves inline draft scores for a round.
 * If all players except one have entered a non-zero score, that last player
 * is automatically assumed to be the round winner (0 points, went out).
 */
export function resolveRoundDraft(
  playerIds: string[],
  drafts: Record<string, string>
): ResolvedRoundDraft {
  const enteredScores: Record<string, number> = {};
  const missingIds: string[] = [];

  for (const id of playerIds) {
    const raw = drafts[id];
    if (raw !== undefined && raw !== '') {
      enteredScores[id] = Math.max(0, parseInt(raw, 10) || 0);
    } else {
      missingIds.push(id);
    }
  }

  const hasExplicitZero = Object.values(enteredScores).some((score) => score === 0);
  const assumedWinnerId =
    playerIds.length >= 2 && missingIds.length === 1 && !hasExplicitZero ? missingIds[0] : null;
  const remainingPlayerIds = assumedWinnerId !== null ? [] : missingIds;

  const resolvedScores: Record<string, number> = { ...enteredScores };
  if (assumedWinnerId !== null) {
    resolvedScores[assumedWinnerId] = 0;
  }

  const wentOutIds = playerIds.filter((id) => resolvedScores[id] === 0);
  const canSave = playerIds.length >= 2 && remainingPlayerIds.length === 0;

  return {
    assumedWinnerId,
    remainingPlayerIds,
    canSave,
    resolvedScores,
    wentOutIds,
  };
}

export function createCompletedGameRecord(game: ActiveGame): CompletedGame {
  const standings = computeStandings(game);
  return {
    id: game.id,
    finishedAt: Date.now(),
    targetScore: game.targetScore,
    roundCount: game.rounds.length,
    standings: standings.map((s) => ({
      playerId: s.player.id,
      name: s.player.name,
      color: s.player.color,
      total: s.total,
      rank: s.rank,
    })),
  };
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
