import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
  type UpdateData,
} from 'firebase/firestore';
import { normalizeCard } from '../normalizeCard';
import { createSeedCards } from '../seedData';
import { readJsonStorage, writeJsonStorage } from '../storage';
import type { CardItem, CardPosition } from '../../types/card';

const LOCAL_STORAGE_KEY = 'mindcards_local_cards_v1';

export function loadLocalCards(defaultWorkspaceId: string): CardItem[] {
  const parsed = readJsonStorage<CardItem[]>(LOCAL_STORAGE_KEY, () => createSeedCards('local-demo'));
  return Array.isArray(parsed)
    ? parsed
        .filter((c) => c && typeof c === 'object')
        .map((c) => normalizeCard(c, c.id, defaultWorkspaceId))
    : [];
}

export function saveLocalCards(cards: CardItem[]): void {
  writeJsonStorage(LOCAL_STORAGE_KEY, cards);
}

export function subscribeCloudCards(
  db: Firestore,
  userId: string,
  defaultWorkspaceId: string,
  onData: (cards: CardItem[]) => void,
  onError: () => void,
) {
  const colRef = collection(db, 'users', userId, 'cards');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const next = snapshot.docs
        .filter((d) => d.data().kind !== 'workspace')
        .map((d) => normalizeCard(d.data() as CardItem, d.id, defaultWorkspaceId));
      onData(next);
    },
    onError,
  );
}

export async function createCloudCard(db: Firestore, userId: string, card: CardItem): Promise<void> {
  await setDoc(doc(db, 'users', userId, 'cards', card.id), card);
}

export async function updateCloudCard(
  db: Firestore,
  userId: string,
  id: string,
  fullPatch: Partial<CardItem>,
): Promise<void> {
  const firestorePatch: UpdateData<CardItem> = {
    ...(fullPatch as UpdateData<CardItem>),
  };
  if ('position' in fullPatch && fullPatch.position === undefined) {
    firestorePatch.position = deleteField();
  }
  await updateDoc(doc(db, 'users', userId, 'cards', id), firestorePatch);
}

export async function updateCloudCardPosition(
  db: Firestore,
  userId: string,
  id: string,
  position: CardPosition,
): Promise<void> {
  await updateDoc(doc(db, 'users', userId, 'cards', id), {
    position,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteCloudCardIds(
  db: Firestore,
  userId: string,
  ids: string[],
): Promise<void> {
  for (let index = 0; index < ids.length; index += 450) {
    const batch = writeBatch(db);
    for (const id of ids.slice(index, index + 450)) {
      batch.delete(doc(db, 'users', userId, 'cards', id));
    }
    await batch.commit();
  }
}

export async function reparentAndDeleteCloudCard(
  db: Firestore,
  userId: string,
  cardId: string,
  newParentId: string | null,
  childIds: string[],
): Promise<void> {
  const batch = writeBatch(db);
  const now = new Date().toISOString();
  for (const childId of childIds) {
    batch.update(doc(db, 'users', userId, 'cards', childId), {
      parentId: newParentId,
      updatedAt: now,
    });
  }
  await batch.commit();
  await deleteDoc(doc(db, 'users', userId, 'cards', cardId));
}

export async function resetCloudCardPositions(
  db: Firestore,
  userId: string,
  cardIds: string[],
): Promise<void> {
  const batch = writeBatch(db);
  for (const id of cardIds) {
    batch.update(doc(db, 'users', userId, 'cards', id), {
      position: deleteField(),
    });
  }
  await batch.commit();
}
