import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
  type UpdateData,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { createSeedCards } from '../lib/seedData';
import { createId, getSubtreeIds } from '../lib/tree';
import { DEFAULT_WORKSPACE_ID } from './useWorkspaces';
import type { CardImage, CardItem, CardPosition } from '../types/card';

const LOCAL_STORAGE_KEY = 'mindcards_local_cards_v1';

function loadLocalCards(): CardItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const seed = createSeedCards('local-demo');
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as CardItem[];
    return Array.isArray(parsed)
      ? parsed.map((c) => ({
          ...c,
          workspaceId: c.workspaceId || DEFAULT_WORKSPACE_ID,
        }))
      : [];
  } catch {
    return createSeedCards('local-demo');
  }
}

function saveLocalCards(cards: CardItem[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(cards));
  } catch {
    // Storage quota exceeded — ignore gracefully
  }
}

export function useCards(userId: string | null) {
  const useCloud = isFirebaseConfigured && Boolean(db) && Boolean(userId);
  const [cards, setCards] = useState<CardItem[]>(() =>
    isFirebaseConfigured ? [] : loadLocalCards(),
  );
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  useEffect(() => {
    if (!useCloud || !db || !userId) {
      setCards(loadLocalCards());
      setLoading(false);
      return;
    }

    setLoading(true);
    const colRef = collection(db, 'users', userId, 'cards');
    const unsub = onSnapshot(
      colRef,
      (snapshot) => {
        const next: CardItem[] = snapshot.docs.filter((d) => d.data().kind !== 'workspace').map((d) => {
          const data = d.data() as CardItem;
          return {
            ...data,
            id: d.id,
            workspaceId: data.workspaceId || DEFAULT_WORKSPACE_ID,
          };
        });
        setCards(next);
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
    );
    return () => unsub();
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
        await setDoc(doc(db, 'users', userId, 'cards', newCard.id), newCard);
      } else {
        persistLocal((prev) => [...prev, newCard]);
      }
      return newCard;
    },
    [cards, persistLocal, useCloud, userId],
  );

  const updateCard = useCallback(
    async (id: string, patch: Partial<CardItem>) => {
      const now = new Date().toISOString();
      const fullPatch = { ...patch, updatedAt: now };

      if (useCloud && db && userId) {
        const firestorePatch: UpdateData<CardItem> = {
          ...(fullPatch as UpdateData<CardItem>),
        };
        if ('position' in patch && patch.position === undefined) {
          firestorePatch.position = deleteField();
        }
        await updateDoc(doc(db, 'users', userId, 'cards', id), firestorePatch);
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
        await updateDoc(doc(db, 'users', userId, 'cards', id), {
          position,
          updatedAt: new Date().toISOString(),
        });
      } else {
        persistLocal((prev) =>
          prev.map((c) =>
            c.id === id ? { ...c, position, updatedAt: new Date().toISOString() } : c,
          ),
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
          const batch = writeBatch(db);
          for (const delId of idsToDelete) {
            batch.delete(doc(db, 'users', userId, 'cards', delId));
          }
          await batch.commit();
        } else {
          persistLocal((prev) => prev.filter((c) => !idsToDelete.has(c.id)));
        }
        return;
      }

      // Reparent direct children to target.parentId
      const directChildren = cards.filter((c) => c.parentId === id);
      if (useCloud && db && userId) {
        const batch = writeBatch(db);
        for (const child of directChildren) {
          batch.update(doc(db, 'users', userId, 'cards', child.id), {
            parentId: target.parentId ?? null,
            updatedAt: new Date().toISOString(),
          });
        }
        await batch.commit();
        await deleteDoc(doc(db, 'users', userId, 'cards', id));
      } else {
        persistLocal((prev) =>
          prev
            .filter((c) => c.id !== id)
            .map((c) =>
              c.parentId === id
                ? { ...c, parentId: target.parentId ?? null, updatedAt: new Date().toISOString() }
                : c,
            ),
        );
      }
    },
    [cards, persistLocal, useCloud, userId],
  );

  const deleteWorkspaceCards = useCallback(async (workspaceId: string) => {
    const ids = cards.filter((card) => card.workspaceId === workspaceId).map((card) => card.id);
    if (useCloud && db && userId) {
      for (let index = 0; index < ids.length; index += 450) {
        const batch = writeBatch(db);
        for (const id of ids.slice(index, index + 450)) {
          batch.delete(doc(db, 'users', userId, 'cards', id));
        }
        await batch.commit();
      }
    } else {
      persistLocal((previous) => previous.filter((card) => card.workspaceId !== workspaceId));
    }
  }, [cards, persistLocal, useCloud, userId]);

  const resetPositions = useCallback(
    async (workspaceId?: string) => {
      const targetCards = workspaceId
        ? cards.filter((c) => c.workspaceId === workspaceId)
        : cards;
      if (useCloud && db && userId) {
        const batch = writeBatch(db);
        for (const c of targetCards) {
          batch.update(doc(db, 'users', userId, 'cards', c.id), {
            position: deleteField(),
          });
        }
        await batch.commit();
      } else {
        const targetIds = new Set(targetCards.map((c) => c.id));
        persistLocal((prev) =>
          prev.map((c) => (targetIds.has(c.id) ? { ...c, position: undefined } : c)),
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
