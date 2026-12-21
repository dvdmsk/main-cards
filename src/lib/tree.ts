import type { CardItem, TaskStats } from '../types/card';

export function sortCardsByOrder(a: CardItem, b: CardItem): number {
  return a.order - b.order || a.copiedAt.localeCompare(b.copiedAt);
}

export function getChildrenMap(cards: CardItem[]): Map<string | null, CardItem[]> {
  const map = new Map<string | null, CardItem[]>();
  for (const card of cards) {
    const key = card.parentId ?? null;
    const list = map.get(key) ?? [];
    list.push(card);
    map.set(key, list);
  }
  for (const list of map.values()) {
    list.sort(sortCardsByOrder);
  }
  return map;
}

/**
 * Returns true if connecting `parentId -> childId` is valid and does not create a cycle.
 */
export function isValidCardConnection(cards: CardItem[], parentId: string, childId: string): boolean {
  if (!parentId || !childId || parentId === childId) return false;
  if (!cards.some((c) => c.id === parentId) || !cards.some((c) => c.id === childId)) return false;
  return !getSubtreeIds(cards, childId).has(parentId);
}

export function getSubtreeIds(cards: CardItem[], rootId: string): Set<string> {
  const childrenMap = getChildrenMap(cards);
  const ids = new Set<string>();
  const stack: string[] = [rootId];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (ids.has(current)) continue;
    ids.add(current);
    const children = childrenMap.get(current) ?? [];
    for (const child of children) {
      stack.push(child.id);
    }
  }
  return ids;
}

export function getAncestorsPath(cards: CardItem[], cardId: string | null): CardItem[] {
  if (!cardId) return [];
  const byId = new Map(cards.map((c) => [c.id, c]));
  const path: CardItem[] = [];
  const visited = new Set<string>();
  let current = byId.get(cardId);
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    path.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path;
}

export function computeCardStats(card: CardItem): TaskStats {
  if (card.taskListMode === 'list') return { total: 0, completed: 0, remaining: 0, percent: 0 };
  const total = card.todos.length;
  const completed = card.todos.filter((t) => t.isCompleted).length;
  const remaining = total - completed;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, remaining, percent };
}

export function computeBranchStats(cards: CardItem[], rootId: string | null): TaskStats {
  const targetCards = rootId
    ? cards.filter((c) => getSubtreeIds(cards, rootId).has(c.id))
    : cards;

  let total = 0;
  let completed = 0;
  for (const card of targetCards) {
    if (card.taskListMode === 'list') continue;
    total += card.todos.length;
    completed += card.todos.filter((t) => t.isCompleted).length;
  }
  const remaining = total - completed;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, remaining, percent };
}

export function countDirectChildren(cards: CardItem[], cardId: string): number {
  let count = 0;
  for (const c of cards) {
    if (c.parentId === cardId) count += 1;
  }
  return count;
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
