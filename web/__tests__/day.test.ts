import { describe, expect, it } from 'vitest';

import { addDays, localDate, localTime, sumMacros } from '@/lib/day';

describe('addDays', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('goes back a week', () => {
    expect(addDays('2026-10-09', -6)).toBe('2026-10-03');
  });
});

describe('local date and time', () => {
  it('formats with zero padding', () => {
    const d = new Date(2026, 0, 5, 7, 3);
    expect(localDate(d)).toBe('2026-01-05');
    expect(localTime(d)).toBe('07:03');
  });
});

describe('sumMacros', () => {
  it('adds items, including numbers sent as strings', () => {
    const total = sumMacros([
      { calories: 140, protein_g: 12, carbs_g: 1, fat_g: 10 },
      // PostgREST can return NUMERIC columns as strings.
      { calories: '80', protein_g: '4', carbs_g: '14', fat_g: '1' } as never,
    ]);
    expect(total).toEqual({
      calories: 220,
      protein_g: 16,
      carbs_g: 15,
      fat_g: 11,
    });
  });

  it('is zero for no items', () => {
    expect(sumMacros([])).toEqual({
      calories: 0,
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
    });
  });
});
