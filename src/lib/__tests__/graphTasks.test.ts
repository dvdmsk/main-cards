import { describe, expect, it } from 'vitest';
import { graphTaskId, graphTasks, taskGraphElements } from '../graphTasks';
import type { CardItem } from '../../types/card';

const card: CardItem = {
  id: 'note', userId: 'u', workspaceId: 'w', parentId: null, order: 0, title: 'Вакансії',
  contentMarkdown: '', contentHtml: '', links: [], images: [], copiedAt: '', updatedAt: '',
  todos: [{ id: 't', text: 'Відгукнутися', isCompleted: false, graphPosition: { x: 12, y: 34 } }],
};

describe('graph tasks', () => {
  it('links note todos and standalone tasks to notes with stable separate node ids', () => {
    const tasks = graphTasks([card], [
      { id: 't', workspaceId: 'w', text: 'Підготувати CV', isCompleted: false, noteId: 'note' },
      { id: 'orphan', workspaceId: 'w', text: 'Окрема задача', isCompleted: false },
    ]);
    expect(tasks).toHaveLength(3);
    expect(tasks[0].nodeId).not.toBe(tasks[1].nodeId);
    expect(tasks[2].nodeId).toBe(graphTaskId('t', 'note'));
    const result = taskGraphElements(tasks, [{ id: 'note', position: { x: 100, y: 100 }, data: {} }]);
    expect(result.edges).toHaveLength(2);
    expect(result.nodes[2].position).toEqual({ x: 12, y: 34 });
    expect(result.edges.every(edge => edge.source === 'note')).toBe(true);
  });
});
