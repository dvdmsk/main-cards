import type { CardItem } from '../types/card';

export type CreatedSort = 'list' | 'newest' | 'oldest';

export function timestampValue(value?: string | null): number | null {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

export function noteCreatedAt(card: Pick<CardItem, 'createdAt' | 'copiedAt'>): string | undefined {
  return timestampValue(card.createdAt) !== null ? card.createdAt : card.copiedAt;
}

export function formatCreatedAt(value?: string | null): string {
  const time = timestampValue(value);
  if (time === null) return 'Дата невідома';
  return new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(time);
}

export function sortByCreated<T>(items: T[], sort: CreatedSort, getDate: (item: T) => string | undefined | null): T[] {
  if (sort === 'list') return [...items];
  return [...items].sort((a, b) => {
    const left = timestampValue(getDate(a));
    const right = timestampValue(getDate(b));
    if (left === null) return right === null ? 0 : 1;
    if (right === null) return -1;
    return sort === 'newest' ? right - left : left - right;
  });
}
