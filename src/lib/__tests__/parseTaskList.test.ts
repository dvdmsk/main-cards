import { describe, expect, it } from 'vitest';
import { parseTaskList, plainTaskText } from '../parseTaskList';

describe('parseTaskList', () => {
  it('collects bullets across paragraphs and strips checklist markers', () => {
    expect(parseTaskList('Вступ\n- Перша\nЗ поясненням\n* [ ] Друга\n1. Третя')).toEqual(['Перша', 'Друга', 'Третя']);
    expect(parseTaskList('Звичайний текст')).toEqual([]);
  });
  it('handles HTML lists without duplicating nested items', () => {
    expect(parseTaskList('', '<ul><li>Один<ul><li>Два</li></ul></li></ul>')).toEqual(['Один', 'Два']);
  });
});

describe('Markdown task labels', () => {
  it('removes emphasis from pasted Markdown bullets and HTML text', () => {
    expect(parseTaskList('- **Важливо.** Перевір.\n- *Далі* й __ще__.')).toEqual([
      'Важливо. Перевір.', 'Далі й ще.',
    ]);
    expect(parseTaskList('', '<ul><li><strong>Важливо.</strong> Перевір.</li></ul>')).toEqual(['Важливо. Перевір.']);
  });
  it('preserves literal stars and code', () => {
    expect(plainTaskText('2 * 3, *.txt, `**код**`')).toBe('2 * 3, *.txt, `**код**`');
  });
});

describe('list marker variations', () => {
  it('supports Markdown, numbered, alphabetic and common Unicode markers', () => {
    expect(parseTaskList('- Один\n+ Два\n* [x] Три\n1) Чотири\n2. П’ять\na) Шість\nIV. Сім\n• Вісім\n✅ Дев’ять\n(10) Десять\nа) Одинадцять'))
      .toEqual(['Один', 'Два', 'Три', 'Чотири', 'П’ять', 'Шість', 'Сім', 'Вісім', 'Дев’ять', 'Десять', 'Одинадцять']);
  });
  it('supports hierarchical numbering and standalone checkboxes', () => {
    expect(parseTaskList('1.2. Розділ\n[ ] Задача\n[x] Готово\n① Перша'))
      .toEqual(['Розділ', 'Задача', 'Готово', 'Перша']);
  });
  it('handles decorated markers and quotes while ignoring code and prose', () => {
    expect(parseTaskList('Вступ\n> **1.** **Перша** задача\n### 2. Друга\n```\n- код\n```\nПояснення'))
      .toEqual(['Перша задача', 'Друга']);
    expect(parseTaskList('Ціна 1. 2. Пояснення\n2026 рік\n2 * 3')).toEqual([]);
  });
});
