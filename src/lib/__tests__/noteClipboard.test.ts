import { describe, expect, it } from 'vitest';
import { noteMarkdown } from '../noteClipboard';

describe('noteMarkdown', () => {
  it('preserves Markdown links and formatting', () => {
    expect(noteMarkdown('Вакансії', '1. **Роль** — [посилання](https://example.com)'))
      .toBe('# Вакансії\n\n1. **Роль** — [посилання](https://example.com)');
  });
  it('does not duplicate the title heading', () => {
    expect(noteMarkdown('План', '# План\n\n- [ ] Задача')).toBe('# План\n\n- [ ] Задача');
  });
  it('converts HTML when Markdown is unavailable', () => {
    expect(noteMarkdown('Тема', '', '<p><strong>Текст</strong></p>')).toBe('# Тема\n\n**Текст**');
  });
});
