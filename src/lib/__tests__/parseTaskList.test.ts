import { describe, expect, it } from 'vitest';
import { parseTaskList } from '../parseTaskList';

describe('parseTaskList', () => {
  it('collects bullets across paragraphs and strips checklist markers', () => {
    expect(parseTaskList('Вступ\n- Перша\nЗ поясненням\n* [ ] Друга\n1. Третя')).toEqual(['Перша', 'Друга', 'Третя']);
    expect(parseTaskList('Звичайний текст')).toEqual([]);
  });
  it('handles HTML lists without duplicating nested items', () => {
    expect(parseTaskList('', '<ul><li>Один<ul><li>Два</li></ul></li></ul>')).toEqual(['Один', 'Два']);
  });
});
