import { useCallback, useEffect, useState } from 'react';
import { db, isFirebaseConfigured } from '../lib/firebase';
import {
  createCloudCard,
  deleteCloudCardIds,
  loadLocalCards,
  reparentAndDeleteCloudCard,
  resetCloudCardPositions,
  saveLocalCards,
  subscribeCloudCards,
  updateCloudCard,
  updateCloudCardPosition,
} from '../lib/repositories/cardRepository';
import { createId, getSubtreeIds } from '../lib/tree';
import { DEFAULT_WORKSPACE_ID } from './useWorkspaces';
import type { CardImage, CardItem, CardPosition } from '../types/card';

export function useCards(userId: string | null) {
  const useCloud = isFirebaseConfigured && Boolean(db) && Boolean(userId);
  const [cards, setCards] = useState<CardItem[]>(() =>
    isFirebaseConfigured ? [] : loadLocalCards(DEFAULT_WORKSPACE_ID),
  );
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  useEffect(() => {
    if (!useCloud || !db || !userId) {
      setCards(loadLocalCards(DEFAULT_WORKSPACE_ID));
      setLoading(false);
      return;
    }

    setLoading(true);
    return subscribeCloudCards(
      db,
      userId,
      DEFAULT_WORKSPACE_ID,
      (next) => {
        setCards(next);
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, [useCloud, userId]);

  const persistLocal = useCallback((updater: (prev: CardItem[]) => CardItem[]) => {
    setCards((prev) => {
      const next = updater(prev);
      saveLocalCards(next);
      return next;
    });
  }, []);

  const addCard = useCallback(
    async (partial: {
      workspaceId: string;
      parentId: string | null;
      title: string;
      contentMarkdown?: string;
      contentHtml?: string;
      images?: CardImage[];
      copiedAt?: string;
    }): Promise<CardItem> => {
      const now = new Date().toISOString();
      const siblings = cards.filter(
        (c) =>
          c.workspaceId === partial.workspaceId &&
          (c.parentId ?? null) === (partial.parentId ?? null),
      );
      const newCard: CardItem = {
        id: createId(),
        userId: userId ?? 'local-demo',
        workspaceId: partial.workspaceId,
        parentId: partial.parentId ?? null,
        order: siblings.length,
        title: partial.title.trim() || 'Нова карточка',
        contentMarkdown: partial.contentMarkdown ?? '',
        contentHtml: partial.contentHtml ?? '',
        todos: [],
        links: [],
        images: partial.images ?? [],
        copiedAt: partial.copiedAt ?? now,
        updatedAt: now,
      };

      if (useCloud && db && userId) {
        await createCloudCard(db, userId, newCard);
      } else {
        persistLocal((prev) => [...prev, newCard]);
      }
      return newCard;
    },
    [cards, persistLocal, useCloud, userId],
  );

  const updateCard = useCallback(
    async (id: string, patch: Partial<CardItem>) => {
      const fullPatch = { ...patch, updatedAt: new Date().toISOString() };
      if (useCloud && db && userId) {
        await updateCloudCard(db, userId, id, fullPatch);
      } else {
        persistLocal((prev) =>
          prev.map((c) => (c.id === id ? { ...c, ...fullPatch } : c)),
        );
      }
    },
    [persistLocal, useCloud, userId],
  );

  const updatePosition = useCallback(
    async (id: string, position: CardPosition) => {
      if (useCloud && db && userId) {
        await updateCloudCardPosition(db, userId, id, position);
      } else {
        const now = new Date().toISOString();
        persistLocal((prev) =>
          prev.map((c) => (c.id === id ? { ...c, position, updatedAt: now } : c)),
        );
      }
    },
    [persistLocal, useCloud, userId],
  );

  const deleteCard = useCallback(
    async (id: string, mode: 'subtree' | 'reparent' = 'reparent') => {
      const target = cards.find((c) => c.id === id);
      if (!target) return;

      if (mode === 'subtree') {
        const idsToDelete = getSubtreeIds(cards, id);
        if (useCloud && db && userId) {
          await deleteCloudCardIds(db, userId, [...idsToDelete]);
        } else {
          persistLocal((prev) => prev.filter((c) => !idsToDelete.has(c.id)));
        }
        return;
      }

      const directChildIds = cards.filter((c) => c.parentId === id).map((c) => c.id);
      if (useCloud && db && userId) {
        await reparentAndDeleteCloudCard(db, userId, id, target.parentId ?? null, directChildIds);
      } else {
        const now = new Date().toISOString();
        persistLocal((prev) =>
          prev
            .filter((c) => c.id !== id)
            .map((c) =>
              c.parentId === id
                ? { ...c, parentId: target.parentId ?? null, updatedAt: now }
                : c,
            ),
        );
      }
    },
    [cards, persistLocal, useCloud, userId],
  );

  const deleteWorkspaceCards = useCallback(
    async (workspaceId: string) => {
      const ids = cards.filter((card) => card.workspaceId === workspaceId).map((card) => card.id);
      if (useCloud && db && userId) {
        await deleteCloudCardIds(db, userId, ids);
      } else {
        persistLocal((previous) => previous.filter((card) => card.workspaceId !== workspaceId));
      }
    },
    [cards, persistLocal, useCloud, userId],
  );

  const resetPositions = useCallback(
    async (workspaceId?: string) => {
      const targetIds = (workspaceId ? cards.filter((c) => c.workspaceId === workspaceId) : cards)
        .map((c) => c.id);
      if (useCloud && db && userId) {
        await resetCloudCardPositions(db, userId, targetIds);
      } else {
        const targetSet = new Set(targetIds);
        persistLocal((prev) =>
          prev.map((c) => (targetSet.has(c.id) ? { ...c, position: undefined } : c)),
        );
      }
    },
    [cards, persistLocal, useCloud, userId],
  );

  return {
    cards,
    loading,
    useCloud,
    addCard,
    updateCard,
    updatePosition,
    deleteCard,
    deleteWorkspaceCards,
    resetPositions,
  };
}
