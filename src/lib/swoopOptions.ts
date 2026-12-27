export interface QuickpickItem {
  value: string;
  label: string;
}

/**
 * Generates standard Swoop score choices in multiples of 5 (0 through maxScore).
 * Standard card values are 5 (A-9), 10 (J/Q/K), and 50 (10/Joker).
 */
export function buildSwoopScoreItems(maxScore = 350): QuickpickItem[] {
  const items: QuickpickItem[] = [];
  for (let score = 0; score <= maxScore; score += 5) {
    const str = String(score);
    items.push({ value: str, label: str });
  }
  return items;
}

export const SWOOP_SCORE_ITEMS: QuickpickItem[] = buildSwoopScoreItems(350);

/**
 * Generates common Swoop game target (end) scores in multiples of 50 (50..1000).
 * 20 items = 4 clean rows of 5 columns in Quickpick-ui.
 */
export function buildTargetScoreItems(minScore = 50, maxScore = 1000, step = 50): QuickpickItem[] {
  const items: QuickpickItem[] = [];
  for (let score = minScore; score <= maxScore; score += step) {
    const str = String(score);
    items.push({ value: str, label: str });
  }
  return items;
}

export const TARGET_SCORE_ITEMS: QuickpickItem[] = buildTargetScoreItems(50, 1000, 50);

/**
 * Prefix-first numeric filter for Swoop scores:
 * 1. Exact match first (e.g. "50" -> 50)
 * 2. Starts-with matches next (e.g. "7" -> 70, 75; "5" -> 5, 50, 55)
 * 3. Contains matches after (e.g. "5" -> 15, 25, 35...)
 */
export function filterSwoopScores(items: QuickpickItem[], query: string): QuickpickItem[] {
  const trimmed = query.trim();
  if (!trimmed) return items;

  const exact: QuickpickItem[] = [];
  const startsWith: QuickpickItem[] = [];
  const contains: QuickpickItem[] = [];

  for (const item of items) {
    const label = item.label.toLowerCase();
    const q = trimmed.toLowerCase();
    if (label === q) {
      exact.push(item);
    } else if (label.startsWith(q)) {
      startsWith.push(item);
    } else if (label.includes(q)) {
      contains.push(item);
    }
  }

  return [...exact, ...startsWith, ...contains];
}
