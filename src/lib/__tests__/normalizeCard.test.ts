import { describe, expect, it } from 'vitest';
import { normalizeCard } from '../normalizeCard';

describe('normalizeCard', () => {
  it('fills sensible defaults for missing or malformed fields', () => {
    const card = normalizeCard(
      {
        title: undefined,
        order: Number.NaN,
        todos: [null as never, { id: 't1', text: 'Task', isCompleted: false }],
        links: 'invalid' as never,
      },
      'card-1',
      'ws-default',
    );

    expect(card.id).toBe('card-1');
    expect(card.workspaceId).toBe('ws-default');
    expect(card.parentId).toBeNull();
    expect(card.order).toBe(0);
    expect(card.title).toBe('Нова карточка');
    expect(card.todos).toEqual([{ id: 't1', text: 'Task', isCompleted: false }]);
    expect(card.links).toEqual([]);
    expect(card.images).toEqual([]);
    expect(card.copiedAt).toBe('1970-01-01T00:00:00.000Z');
  });

  it('preserves valid fields and falls back copiedAt to updatedAt', () => {
    const card = normalizeCard(
      {
        userId: 'u1',
        workspaceId: 'ws-custom',
        parentId: 'p1',
        order: 3,
        title: 'My Card',
        contentMarkdown: '# Hello',
        updatedAt: '2026-05-10T12:00:00.000Z',
      },
      'card-2',
      'ws-default',
    );

    expect(card.workspaceId).toBe('ws-custom');
    expect(card.parentId).toBe('p1');
    expect(card.order).toBe(3);
    expect(card.title).toBe('My Card');
    expect(card.copiedAt).toBe('2026-05-10T12:00:00.000Z');
    expect(card.updatedAt).toBe('2026-05-10T12:00:00.000Z');
  });
});
