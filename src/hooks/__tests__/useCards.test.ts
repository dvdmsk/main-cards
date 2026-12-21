import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/firebase', () => ({
  db: null,
  isFirebaseConfigured: false,
}));

import { useCards } from '../useCards';

describe('useCards (local mode)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('seeds initial cards and supports add, update, and delete with subtree or reparent', async () => {
    const { result } = renderHook(() => useCards(null));
    const initialCount = result.current.cards.length;
    expect(initialCount).toBeGreaterThan(0);

    let parentId = '';
    let childId = '';

    await act(async () => {
      const parent = await result.current.addCard({
        workspaceId: 'default-workspace',
        parentId: null,
        title: 'Parent Card',
      });
      parentId = parent.id;
    });

    await act(async () => {
      const child = await result.current.addCard({
        workspaceId: 'default-workspace',
        parentId,
        title: 'Child Card',
      });
      childId = child.id;
    });

    expect(result.current.cards.some((c) => c.id === parentId)).toBe(true);
    expect(result.current.cards.some((c) => c.id === childId && c.parentId === parentId)).toBe(
      true,
    );

    await act(async () => {
      await result.current.updateCard(parentId, { title: 'Updated Parent' });
    });
    expect(result.current.cards.find((c) => c.id === parentId)?.title).toBe('Updated Parent');

    await act(async () => {
      await result.current.deleteCard(parentId, 'reparent');
    });
    expect(result.current.cards.some((c) => c.id === parentId)).toBe(false);
    expect(result.current.cards.find((c) => c.id === childId)?.parentId).toBeNull();
  });
});
