import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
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

/**
 * Subscribes to `workspaces/{workspaceId}/cards` for all workspaces the user belongs to.
 */
export function subscribeWorkspacesCards(
  db: Firestore,
  workspaceIds: string[],
  onData: (cards: CardItem[]) => void,
  onError: () => void,
): () => void {
  if (workspaceIds.length === 0) {
    onData([]);
    return () => undefined;
  }

  const byWorkspace = new Map<string, CardItem[]>();
  const initialized = new Set<string>();

  const emit = () => {
    if (initialized.size < workspaceIds.length) return;
    const merged: CardItem[] = [];
    for (const id of workspaceIds) {
      merged.push(...(byWorkspace.get(id) ?? []));
    }
    onData(merged);
  };

  const unsubs = workspaceIds.map((workspaceId) => {
    const colRef = collection(db, 'workspaces', workspaceId, 'cards');
    return onSnapshot(
      colRef,
      (snapshot) => {
        const list = snapshot.docs.map((d) =>
          normalizeCard({ ...(d.data() as Partial<CardItem>), workspaceId }, d.id, workspaceId),
        );
        byWorkspace.set(workspaceId, list);
        initialized.add(workspaceId);
        emit();
      },
      onError,
    );
  });

  return () => {
    for (const unsub of unsubs) unsub();
  };
}

export async function loadCloudWorkspaceCards(db: Firestore, workspaceId: string): Promise<CardItem[]> {
  const snapshot = await getDocs(collection(db, 'workspaces', workspaceId, 'cards'));
  return snapshot.docs.map((d) => normalizeCard({ ...d.data(), workspaceId }, d.id, workspaceId));
}

export async function createCloudCard(db: Firestore, card: CardItem): Promise<void> {
  await setDoc(doc(db, 'workspaces', card.workspaceId, 'cards', card.id), card);
}

export async function updateCloudCard(
  db: Firestore,
  workspaceId: string,
  id: string,
  fullPatch: Partial<CardItem>,
): Promise<void> {
  const firestorePatch: UpdateData<CardItem> = {
    ...(fullPatch as UpdateData<CardItem>),
  };
  if ('position' in fullPatch && fullPatch.position === undefined) {
    firestorePatch.position = deleteField();
  }
  await updateDoc(doc(db, 'workspaces', workspaceId, 'cards', id), firestorePatch);
}

export async function updateCloudCardPosition(
  db: Firestore,
  workspaceId: string,
  id: string,
  position: CardPosition,
): Promise<void> {
  await updateDoc(doc(db, 'workspaces', workspaceId, 'cards', id), {
    position,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteCloudCardIds(
  db: Firestore,
  workspaceId: string,
  ids: string[],
): Promise<void> {
  for (let index = 0; index < ids.length; index += 450) {
    const batch = writeBatch(db);
    for (const id of ids.slice(index, index + 450)) {
      batch.delete(doc(db, 'workspaces', workspaceId, 'cards', id));
    }
    await batch.commit();
  }
}

export async function reparentAndDeleteCloudCard(
  db: Firestore,
  workspaceId: string,
  cardId: string,
  newParentId: string | null,
  childIds: string[],
): Promise<void> {
  const batch = writeBatch(db);
  const now = new Date().toISOString();
  for (const childId of childIds) {
    batch.update(doc(db, 'workspaces', workspaceId, 'cards', childId), {
      parentId: newParentId,
      updatedAt: now,
    });
  }
  await batch.commit();
  await deleteDoc(doc(db, 'workspaces', workspaceId, 'cards', cardId));
}

export async function resetCloudCardPositions(
  db: Firestore,
  workspaceId: string,
  cardIds: string[],
): Promise<void> {
  const batch = writeBatch(db);
  for (const id of cardIds) {
    batch.update(doc(db, 'workspaces', workspaceId, 'cards', id), {
      position: deleteField(),
    });
  }
  await batch.commit();
}

/** Persist a layout in bounded batches, keeping each workspace's cards together. */
export async function updateCloudCardLayouts(
  db: Firestore, entries: { workspaceId: string; id: string; patch: Partial<CardItem> }[],
): Promise<void> {
  for (let offset = 0; offset < entries.length; offset += 450) {
    const batch = writeBatch(db);
    for (const { workspaceId, id, patch } of entries.slice(offset, offset + 450)) {
      batch.update(doc(db, 'workspaces', workspaceId, 'cards', id), {
        ...patch, updatedAt: new Date().toISOString(),
      });
    }
    await batch.commit();
  }
}
