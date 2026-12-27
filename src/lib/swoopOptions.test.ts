import { describe, expect, it } from 'vitest';
import {
  buildSwoopScoreItems,
  filterSwoopScores,
  SWOOP_SCORE_ITEMS,
  TARGET_SCORE_ITEMS,
} from './swoopOptions';

describe('Quickpick Swoop score options & prefix-first filtering', () => {
  it('generates multiples of 5 from 0 through 350', () => {
    expect(SWOOP_SCORE_ITEMS[0]).toEqual({ value: '0', label: '0' });
    expect(SWOOP_SCORE_ITEMS[1]).toEqual({ value: '5', label: '5' });
    expect(SWOOP_SCORE_ITEMS[SWOOP_SCORE_ITEMS.length - 1]).toEqual({
      value: '350',
      label: '350',
    });
    expect(SWOOP_SCORE_ITEMS).toHaveLength(71);
  });

  it('prioritizes exact and prefix matches before contains matches', () => {
    const items = buildSwoopScoreItems(100);

    const for5 = filterSwoopScores(items, '5').map((i) => i.value);
    expect(for5.slice(0, 3)).toEqual(['5', '50', '55']);

    const for7 = filterSwoopScores(items, '7').map((i) => i.value);
    expect(for7.slice(0, 2)).toEqual(['70', '75']);

    const for50 = filterSwoopScores(items, '50').map((i) => i.value);
    expect(for50).toEqual(['50']);
  });

  it('generates 20 clean target end scores from 50 to 1000 in steps of 50', () => {
    expect(TARGET_SCORE_ITEMS).toHaveLength(20);
    expect(TARGET_SCORE_ITEMS[0]).toEqual({ value: '50', label: '50' });
    expect(TARGET_SCORE_ITEMS[TARGET_SCORE_ITEMS.length - 1]).toEqual({
      value: '1000',
      label: '1000',
    });
  });
});
