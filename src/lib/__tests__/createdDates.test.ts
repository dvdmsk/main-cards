import { describe, expect, it } from 'vitest';
import { formatCreatedAt, noteCreatedAt, sortByCreated, timestampValue } from '../createdDates';

describe('created dates', () => {
  it('sorts by creation time with unknown dates last in both directions', () => {
    const items = [{ id: 'unknown' }, { id: 'old', date: '2024-01-01T10:00:00Z' }, { id: 'new', date: '2025-01-01T10:00:00Z' }];
    expect(sortByCreated(items, 'newest', item => item.date).map(item => item.id)).toEqual(['new', 'old', 'unknown']);
    expect(sortByCreated(items, 'oldest', item => item.date).map(item => item.id)).toEqual(['old', 'new', 'unknown']);
    expect(sortByCreated(items, 'list', item => item.date)).toEqual(items);
  });
  it('uses the recorded note timestamp for older notes', () => {
    expect(noteCreatedAt({ copiedAt: '2024-01-01T00:00:00Z' })).toBe('2024-01-01T00:00:00Z');
    expect(timestampValue('invalid')).toBeNull();
    expect(formatCreatedAt()).toBe('Дата невідома');
  });
});
