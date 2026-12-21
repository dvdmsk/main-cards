import { describe, expect, it } from 'vitest';
import {
  computeBranchStats,
  computeCardStats,
  countDirectChildren,
  getAncestorsPath,
  getChildrenMap,
  getSubtreeIds,
  isValidCardConnection,
  sortCardsByOrder,
} from '../tree';
import type { CardItem } from '../../types/card';

function makeCard(overrides: Partial<CardItem> & { id: string }): CardItem {
  return {
    userId: 'u1',
    workspaceId: 'w1',
    parentId: null,
    order: 0,
    title: overrides.id,
    contentMarkdown: '',
    contentHtml: '',
    todos: [],
    links: [],
    images: [],
    copiedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('tree utilities', () => {
  it('sorts cards by order and then copiedAt', () => {
    const a = makeCard({ id: 'a', order: 2, copiedAt: '2026-01-01T00:00:00.000Z' });
    const b = makeCard({ id: 'b', order: 1, copiedAt: '2026-01-03T00:00:00.000Z' });
    const c = makeCard({ id: 'c', order: 1, copiedAt: '2026-01-02T00:00:00.000Z' });

    expect([a, b, c].sort(sortCardsByOrder).map((x) => x.id)).toEqual(['c', 'b', 'a']);
  });

  it('groups children by parentId and sorts siblings', () => {
    const cards = [
      makeCard({ id: 'root', parentId: null }),
      makeCard({ id: 'c2', parentId: 'root', order: 2 }),
      makeCard({ id: 'c1', parentId: 'root', order: 1 }),
    ];
    const map = getChildrenMap(cards);
    expect(map.get(null)?.map((c) => c.id)).toEqual(['root']);
    expect(map.get('root')?.map((c) => c.id)).toEqual(['c1', 'c2']);
  });

  it('collects subtree ids safely even if a cycle exists', () => {
    const cards = [
      makeCard({ id: 'a', parentId: 'b' }),
      makeCard({ id: 'b', parentId: 'a' }),
      makeCard({ id: 'c', parentId: 'b' }),
    ];
    const ids = getSubtreeIds(cards, 'a');
    expect(ids).toEqual(new Set(['a', 'b', 'c']));
  });

  it('returns ancestor path from root to target card', () => {
    const cards = [
      makeCard({ id: 'root', parentId: null }),
      makeCard({ id: 'child', parentId: 'root' }),
      makeCard({ id: 'leaf', parentId: 'child' }),
    ];
    expect(getAncestorsPath(cards, 'leaf').map((c) => c.id)).toEqual(['root', 'child', 'leaf']);
    expect(getAncestorsPath(cards, null)).toEqual([]);
  });

  it('computes card and branch todo stats', () => {
    const root = makeCard({
      id: 'root',
      todos: [
        { id: 't1', text: 'One', isCompleted: true },
        { id: 't2', text: 'Two', isCompleted: false },
      ],
    });
    const child = makeCard({
      id: 'child',
      parentId: 'root',
      todos: [{ id: 't3', text: 'Three', isCompleted: true }],
    });
    const other = makeCard({
      id: 'other',
      todos: [{ id: 't4', text: 'Four', isCompleted: false }],
    });

    expect(computeCardStats(root)).toEqual({
      total: 2,
      completed: 1,
      remaining: 1,
      percent: 50,
    });
    expect(computeBranchStats([root, child, other], 'root')).toEqual({
      total: 3,
      completed: 2,
      remaining: 1,
      percent: 67,
    });
    expect(computeBranchStats([root, child, other], null)).toEqual({
      total: 4,
      completed: 2,
      remaining: 2,
      percent: 50,
    });
  });

  it('counts direct children', () => {
    const cards = [
      makeCard({ id: 'root' }),
      makeCard({ id: 'c1', parentId: 'root' }),
      makeCard({ id: 'c2', parentId: 'root' }),
      makeCard({ id: 'g1', parentId: 'c1' }),
    ];
    expect(countDirectChildren(cards, 'root')).toBe(2);
    expect(countDirectChildren(cards, 'g1')).toBe(0);
  });

  it('validates connections and prevents self-links and cycles', () => {
    const cards = [
      makeCard({ id: 'root', parentId: null }),
      makeCard({ id: 'child', parentId: 'root' }),
      makeCard({ id: 'grandchild', parentId: 'child' }),
      makeCard({ id: 'other', parentId: null }),
    ];

    expect(isValidCardConnection(cards, 'root', 'root')).toBe(false);
    expect(isValidCardConnection(cards, 'grandchild', 'root')).toBe(false);
    expect(isValidCardConnection(cards, 'missing', 'root')).toBe(false);
    expect(isValidCardConnection(cards, 'root', 'other')).toBe(true);
  });
});
