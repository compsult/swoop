export interface RosterPlayer {
  id: string;
  name: string;
  color: string;
  gamesPlayed: number;
  lastPlayedAt: number;
}

export interface GamePlayer {
  id: string;
  name: string;
  color: string;
  seatIndex: number;
  startingScore: number;
}

export interface RoundRecord {
  id: string;
  roundNumber: number;
  /** Map of playerId -> score entered for this round (undefined if player hadn't joined yet) */
  scores: Record<string, number>;
  /** Player IDs marked as having gone out (0 points) in this round */
  wentOutIds: string[];
  createdAt: number;
}

export interface ActiveGame {
  id: string;
  players: GamePlayer[];
  rounds: RoundRecord[];
  /** Target score that ends the game (e.g. 300). null means Unlimited rounds. */
  targetScore: number | null;
  startedAt: number;
  /** True if the user chose to keep playing past targetScore */
  continuedPastTarget: boolean;
  /** True if the game was explicitly finished */
  finished: boolean;
}

export interface CompletedGame {
  id: string;
  finishedAt: number;
  targetScore: number | null;
  roundCount: number;
  standings: Array<{
    playerId: string;
    name: string;
    color: string;
    total: number;
    rank: number;
  }>;
}

export type ThemePreference = 'system' | 'light' | 'dark';

export interface AppState {
  version: 1;
  roster: RosterPlayer[];
  selectedPlayerIds: string[];
  preferredTargetScore: number | null;
  activeGame: ActiveGame | null;
  history: CompletedGame[];
  theme: ThemePreference;
  hasSeenWelcome: boolean;
}

export interface PlayerStanding {
  player: GamePlayer;
  total: number;
  rank: number;
  isLeader: boolean;
  isBusted: boolean;
  lastRoundScore: number | null;
  lastRoundWentOut: boolean;
  progressPct: number;
}
