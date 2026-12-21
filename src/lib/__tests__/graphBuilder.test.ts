import { describe, expect, it, vi } from 'vitest';
import { buildGraphElements } from '../graphBuilder';
import type { CardItem } from '../../types/card';

function makeCard(id: string, parentId: string | null = null, position?: { x: number; y: number }): CardItem {
  return {
    id,
    userId: 'u1',
    workspaceId: 'w1',
    parentId,
    order: 0,
    position,
    title: id,
    contentMarkdown: '',
    contentHtml: '',
    todos: [],
    links: [],
    images: [],
    copiedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('buildGraphElements', () => {
  const handlers = {
    onAddChild: vi.fn(),
    onSelectCard: vi.fn(),
    onDeleteCard: vi.fn(),
  };

  it('builds nodes and edges and preserves existing positions while auto-layouting missing ones', () => {
    const cards = [
      makeCard('root', null, { x: 100, y: 200 }),
      makeCard('child', 'root'),
    ];

    const { nodes, edges } = buildGraphElements(cards, 'child', handlers);

    expect(nodes).toHaveLength(2);
    expect(nodes.find((n) => n.id === 'root')?.position).toEqual({ x: 100, y: 200 });
    const childNode = nodes.find((n) => n.id === 'child');
    expect(childNode?.data.isSelected).toBe(true);
    expect(childNode?.position).toBeDefined();

    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({
      source: 'root',
      target: 'child',
      data: {
        siblingIndex: 0,
        siblingCount: 1,
        isHighlighted: true,
      },
    });
  });

  it('ignores edges whose parentId does not exist in the workspace cards', () => {
    const cards = [makeCard('orphan', 'missing-parent', { x: 10, y: 20 })];
    const { nodes, edges } = buildGraphElements(cards, null, handlers);

    expect(nodes).toHaveLength(1);
    expect(edges).toHaveLength(0);
  });
});
