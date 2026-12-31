import { useCallback, useEffect, useRef, useState } from 'react';
import { db, isFirebaseConfigured } from '../lib/firebase';
import {
  createCloudCard,
  deleteCloudCardIds,
  loadLocalCards,
  loadCloudWorkspaceCards,
  reparentAndDeleteCloudCard,
  resetCloudCardPositions,
  saveLocalCards,
  subscribeWorkspacesCards,
  updateCloudCard,
  updateCloudCardPosition,
  updateCloudCardLayouts,
} from '../lib/repositories/cardRepository';
import { createId, getSubtreeIds } from '../lib/tree';
import { DEFAULT_WORKSPACE_ID } from './useWorkspaces';
import type { CardImage, CardItem, CardPosition } from '../types/card';

export function useCards(userId: string | null, workspaceIds: string[] = [], activeWorkspaceId?: string) {
  const useCloud = isFirebaseConfigured && Boolean(db) && Boolean(userId);
  const [cards, setCards] = useState<CardItem[]>(() =>
    isFirebaseConfigured ? [] : loadLocalCards(DEFAULT_WORKSPACE_ID),
  );
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  // Keep up to three recently opened workspaces live. Switching between them
  // does not recreate listeners or fetch their documents again.
  const cache = useRef(new Map<string, { cards: CardItem[]; unsubscribe: () => void }>());
  const workspaceKey = [...workspaceIds].sort().join(',');
  const allowedIds = useRef(new Set(workspaceIds));
  allowedIds.current = new Set(workspaceIds);
  useEffect(() => {
    const entries = cache.current;
    return () => {
      for (const entry of entries.values()) entry.unsubscribe();
      entries.clear();
    };
  }, [userId, useCloud]);

  useEffect(() => {
    if (!useCloud || !db || !userId) {
      setCards(loadLocalCards(DEFAULT_WORKSPACE_ID));
      setLoading(false);
      return;
    }
    const entries = cache.current;
    for (const [id, entry] of entries) {
      if (!allowedIds.current.has(id)) { entry.unsubscribe(); entries.delete(id); }
    }
    const publish = () => setCards([...entries.values()].flatMap((entry) => entry.cards));
    if (!activeWorkspaceId || !allowedIds.current.has(activeWorkspaceId)) {
      publish();
      setLoading(false);
      return;
    }
    const cached = entries.get(activeWorkspaceId);
    if (cached) {
      entries.delete(activeWorkspaceId);
      entries.set(activeWorkspaceId, cached);
      publish();
      setLoading(false);
      return;
    }
    setLoading(true);
    const entry = { cards: [] as CardItem[], unsubscribe: () => {} };
    entries.set(activeWorkspaceId, entry);
    entry.unsubscribe = subscribeWorkspacesCards(db, [activeWorkspaceId], (next) => {
      entry.cards = next;
      publish();
      setLoading(false);
    }, () => {
      entries.delete(activeWorkspaceId);
      publish();
      setLoading(false);
    });
    while (entries.size > 3) {
      const oldest = entries.keys().next().value;
      if (!oldest || oldest === activeWorkspaceId) break;
      entries.get(oldest)?.unsubscribe();
      entries.delete(oldest);
    }
    publish();
  }, [useCloud, userId, activeWorkspaceId, workspaceKey]);

  const persistLocal = useCallback((updater: (prev: CardItem[]) => CardItem[]) => {
    setCards((prev) => {
      const next = updater(prev);
      saveLocalCards(next);
      return next;
    });
  }, []);

  const addCard = useCallback(
    async (partial: {
      id?: string;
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
        id: partial.id || createId(),
        userId: userId ?? 'local-demo',
        workspaceId: partial.workspaceId,
        parentId: partial.parentId ?? null,
        order: siblings.length,
        title: partial.title.trim() || 'Нова нотатка',
        contentMarkdown: partial.contentMarkdown ?? '',
        contentHtml: partial.contentHtml ?? '',
        todos: [],
        links: [],
        images: partial.images ?? [],
        createdAt: now,
        copiedAt: partial.copiedAt ?? now,
        updatedAt: now,
      };

      if (useCloud && db && userId) {
        setCards((prev) => (prev.some((c) => c.id === newCard.id) ? prev : [...prev, newCard]));
        try {
          await createCloudCard(db, newCard);
        } catch (cause) {
          setCards((prev) => prev.filter((c) => c.id !== newCard.id));
          throw cause;
        }
      } else {
        persistLocal((prev) => [...prev, newCard]);
      }
      return newCard;
    },
    [cards, persistLocal, useCloud, userId],
  );

  const updateCard = useCallback(
    async (id: string, patch: Partial<CardItem>, workspaceIdOverride?: string) => {
      const fullPatch = { ...patch, updatedAt: new Date().toISOString() };
      if (useCloud && db && userId) {
        const target = cards.find((c) => c.id === id);
        const wsId = target?.workspaceId ?? workspaceIdOverride ?? activeWorkspaceId;
        if (!wsId) return;
        await updateCloudCard(db, wsId, id, fullPatch);
      } else {
        persistLocal((prev) =>
          prev.map((c) => (c.id === id ? { ...c, ...fullPatch } : c)),
        );
      }
    },
    [activeWorkspaceId, cards, persistLocal, useCloud, userId],
  );

  const updatePosition = useCallback(
    async (id: string, position: CardPosition) => {
      if (useCloud && db && userId) {
        const target = cards.find((c) => c.id === id);
        if (!target) return;
        await updateCloudCardPosition(db, target.workspaceId, id, position);
      } else {
        const now = new Date().toISOString();
        persistLocal((prev) =>
          prev.map((c) => (c.id === id ? { ...c, position, updatedAt: now } : c)),
        );
      }
    },
    [cards, persistLocal, useCloud, userId],
  );

  const updateCardLayouts = useCallback(async (patches: Map<string, Partial<CardItem>>) => {
    if (useCloud && db && userId) {
      const entries = cards.filter(card => patches.has(card.id)).map(card => ({
        workspaceId: card.workspaceId, id: card.id, patch: patches.get(card.id)!,
      }));
      await updateCloudCardLayouts(db, entries);
    } else {
      const now = new Date().toISOString();
      persistLocal(prev => prev.map(card => patches.has(card.id)
        ? { ...card, ...patches.get(card.id), updatedAt: now } : card));
    }
  }, [cards, persistLocal, useCloud, userId]);

  const deleteCard = useCallback(
    async (id: string, mode: 'subtree' | 'reparent' = 'reparent') => {
      const target = cards.find((c) => c.id === id);
      if (!target) return;

      if (mode === 'subtree') {
        const idsToDelete = getSubtreeIds(cards, id);
        if (useCloud && db && userId) {
          await deleteCloudCardIds(db, target.workspaceId, [...idsToDelete]);
        } else {
          persistLocal((prev) => prev.filter((c) => !idsToDelete.has(c.id)));
        }
        return;
      }

      const directChildIds = cards.filter((c) => c.parentId === id).map((c) => c.id);
      if (useCloud && db && userId) {
        await reparentAndDeleteCloudCard(
          db,
          target.workspaceId,
          id,
          target.parentId ?? null,
          directChildIds,
        );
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
      const workspaceCards = useCloud && db && userId
        ? await loadCloudWorkspaceCards(db, workspaceId)
        : cards.filter((card) => card.workspaceId === workspaceId);
      const ids = workspaceCards.map((card) => card.id);
      if (useCloud && db && userId) {
        await deleteCloudCardIds(db, workspaceId, ids);
      } else {
        persistLocal((previous) => previous.filter((card) => card.workspaceId !== workspaceId));
      }
      return ids;
    },
    [cards, persistLocal, useCloud, userId],
  );

  const resetPositions = useCallback(
    async (workspaceId?: string) => {
      const targetCards = workspaceId ? cards.filter((c) => c.workspaceId === workspaceId) : cards;
      if (useCloud && db && userId) {
        const byWs = new Map<string, string[]>();
        for (const c of targetCards) {
          const list = byWs.get(c.workspaceId) ?? [];
          list.push(c.id);
          byWs.set(c.workspaceId, list);
        }
        await Promise.all(
          [...byWs.entries()].map(([wsId, ids]) => resetCloudCardPositions(db!, wsId, ids)),
        );
      } else {
        const targetSet = new Set(targetCards.map((c) => c.id));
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
    updateCardLayouts,
    deleteCard,
    deleteWorkspaceCards,
    resetPositions,
  };
}
