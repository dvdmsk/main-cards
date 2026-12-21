import { describe, expect, it } from 'vitest';
import { clampSelectedMonthDate, getMonthGridMeta, getStartOfDayTimestamp } from '../calendar';

describe('calendar utilities', () => {
  it('computes Monday-first offset and days in month', () => {
    // Feb 2024 (leap year) starts on Thursday (offset 3 in Mon-Sun)
    expect(getMonthGridMeta(2024, 1)).toEqual({ firstDayOffset: 3, daysInMonth: 29 });
    // Jan 2026 starts on Thursday (offset 3) and has 31 days
    expect(getMonthGridMeta(2026, 0)).toEqual({ firstDayOffset: 3, daysInMonth: 31 });
  });

  it('clamps day to last day of target month and prevents selecting past dates', () => {
    const now = new Date(2026, 1, 15, 10, 0);
    const current = new Date(2026, 0, 31, 14, 30);

    // Jan 31 -> Feb 2026 (28 days) -> Feb 28
    const feb = clampSelectedMonthDate(current, 2026, 1, now);
    expect(feb.getFullYear()).toBe(2026);
    expect(feb.getMonth()).toBe(1);
    expect(feb.getDate()).toBe(28);
    expect(feb.getHours()).toBe(14);
    expect(feb.getMinutes()).toBe(30);

    // Selecting earlier than today clamps to now's date
    const earlier = new Date(2026, 2, 5, 9, 0);
    const clamped = clampSelectedMonthDate(earlier, 2026, 1, now);
    expect(clamped.getTime()).toBeGreaterThanOrEqual(getStartOfDayTimestamp(now));
  });
});
