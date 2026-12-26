import { describe, expect, it } from 'vitest';
import { detachedTask } from '../detachTask';
import type { CardItem } from '../../types/card';

describe('detaching note tasks', () => {
  it('preserves task state and attachment and reminder references', () => {
    const card: CardItem = {
      id: 'note', userId: 'u', workspaceId: 'w', title: 'Нотатка', parentId: null, order: 0,
      contentMarkdown: '', contentHtml: '', links: [], images: [], copiedAt: '', updatedAt: '',
      todos: [{ id: 'todo', text: 'Задача', isCompleted: true, plannedDate: '2026-12-25', assigneeId: 'u' }],
    };
    const task = detachedTask(card, card.todos[0], 'new');
    expect(task).toMatchObject({
      id: 'new', workspaceId: 'w', noteId: null, text: 'Задача', isCompleted: true,
      plannedDate: '2026-12-25', assigneeId: 'u', attachmentKey: 'card:note:todo',
      reminderOrigin: { cardId: 'note', todoId: 'todo' },
    });
  });
});
