import { describe, expect, it } from 'vitest';
import { localDateKey, matchesDay, relativeDateKey, taskClipboardText, taskImportItems } from '../taskPlanning';

describe('task planning', () => {
  const now = new Date(2026, 11, 21, 23, 30);
  it('groups by local calendar day, including past and future dates', () => {
    expect(localDateKey(now)).toBe('2026-12-21');
    expect(relativeDateKey(1, now)).toBe('2026-12-22');
    expect(matchesDay('2026-12-21', 'today', now)).toBe(true);
    expect(matchesDay('2026-12-22', 'tomorrow', now)).toBe(true);
    expect(matchesDay('2026-12-20', 'scheduled', now)).toBe(true);
    expect(matchesDay('2026-12-23', 'scheduled', now)).toBe(true);
    expect(matchesDay(null, 'undated', now)).toBe(true);
    expect(matchesDay(null, 'today', now)).toBe(false);
  });
  it('imports numbered lists without their markers', () => {
    expect(taskImportItems('План\n1. **Перша** задача\n2. Друга задача')).toEqual(['Перша задача', 'Друга задача']);
    expect(taskImportItems('Одна задача')).toEqual(['Одна задача']);
    expect(taskClipboardText('', '<ol><li>Перша</li><li>Друга</li></ol>')).toBe('- Перша\n- Друга');
  });
});
