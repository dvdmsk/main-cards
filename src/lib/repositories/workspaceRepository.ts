import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { normalizeCard } from '../normalizeCard';
import { readJsonStorage, writeJsonStorage } from '../storage';
import { createId } from '../tree';
import type { CardItem, Workspace, WorkspaceMember } from '../../types/card';

const LOCAL_WORKSPACES_KEY = 'mindcards_local_workspaces_v1';

export function defaultWorkspaceIdForUser(userId: string | null): string {
  return userId ? `default-${userId}` : 'default-workspace';
}

export function createDefaultWorkspace(member: WorkspaceMember): Workspace {
  return {
    id: defaultWorkspaceIdForUser(member.uid),
    userId: member.uid,
    name: 'Основний розділ',
    createdAt: new Date().toISOString(),
    memberIds: [member.uid],
    members: { [member.uid]: member },
  };
}

export function normalizeWorkspace(raw: Partial<Workspace>, id: string, fallbackUid: string): Workspace {
  const memberIds = Array.isArray(raw.memberIds) && raw.memberIds.length
    ? raw.memberIds.filter((v): v is string => typeof v === 'string' && Boolean(v))
    : [raw.userId || fallbackUid];
  const members: Record<string, WorkspaceMember> =
    raw.members && typeof raw.members === 'object' ? { ...raw.members } : {};
  for (const uid of memberIds) {
    if (!members[uid]) {
      members[uid] = { uid, displayName: 'Користувач' };
    }
  }
  return {
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : fallbackUid,
    name: typeof raw.name === 'string' && raw.name ? raw.name : 'Новий розділ',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : '',
    memberIds,
    members,
    ...(typeof raw.inviteCode === 'string' ? { inviteCode: raw.inviteCode } : {}),
    ...(raw.appearance && /^#[0-9a-f]{6}$/i.test(raw.appearance.color) ? { appearance: raw.appearance } : {}),
  };
}

export function loadLocalWorkspaces(): Workspace[] {
  const fallbackMember: WorkspaceMember = { uid: 'local-demo', displayName: 'Локальний користувач' };
  const parsed = readJsonStorage<Workspace[]>(LOCAL_WORKSPACES_KEY, () => [
    createDefaultWorkspace({ ...fallbackMember, uid: '' }),
  ]);
  if (!Array.isArray(parsed) || !parsed.length) {
    return [createDefaultWorkspace({ ...fallbackMember, uid: '' })];
  }
  return parsed.map((ws) => normalizeWorkspace(ws, ws.id, 'local-demo'));
}

export function saveLocalWorkspaces(list: Workspace[]): void {
  writeJsonStorage(LOCAL_WORKSPACES_KEY, list);
}

export function subscribeCloudWorkspaces(
  db: Firestore,
  userId: string,
  onData: (workspaces: Workspace[]) => void,
  onError: (cause: unknown) => void,
) {
  const q = query(collection(db, 'workspaces'), where('memberIds', 'array-contains', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((item) =>
        normalizeWorkspace(item.data() as Partial<Workspace>, item.id, userId),
      );
      onData(list);
    },
    onError,
  );
}

export async function writeCloudWorkspace(db: Firestore, workspace: Workspace): Promise<void> {
  const clean = Object.fromEntries(
    Object.entries(workspace).filter(([, value]) => value !== undefined),
  );
  await setDoc(doc(db, 'workspaces', workspace.id), clean);
}

export async function deleteCloudWorkspace(
  db: Firestore,
  workspaceId: string,
  ownerUid?: string | null,
): Promise<void> {
  const tasks = await getDocs(collection(db, 'workspaces', workspaceId, 'tasks'));
  for (let i = 0; i < tasks.docs.length; i += 450) {
    const batch = writeBatch(db);
    tasks.docs.slice(i, i + 450).forEach(task => batch.delete(task.ref));
    await batch.commit();
  }
  try {
    const attachments = await getDocs(collection(db, 'workspaces', workspaceId, 'taskAttachments'));
    for (let i = 0; i < attachments.docs.length; i += 400) {
      const batch = writeBatch(db);
      attachments.docs.slice(i, i + 400).forEach(att => batch.delete(att.ref));
      await batch.commit();
    }
  } catch {
    // Do not block workspace deletion if attachments cleanup fails
  }
  await deleteDoc(doc(db, 'workspaces', workspaceId));
  if (ownerUid) {
    try {
      await deleteDoc(doc(db, 'users', ownerUid, 'workspaces', workspaceId));
      if (workspaceId === defaultWorkspaceIdForUser(ownerUid)) {
        await deleteDoc(doc(db, 'users', ownerUid, 'workspaces', 'default-workspace'));
      }
    } catch {
      // Legacy doc may not exist
    }
  }
}

export async function createWorkspaceInvite(
  db: Firestore,
  workspace: Workspace,
  createdBy: string,
): Promise<string> {
  const workspaceRef = doc(db, 'workspaces', workspace.id);
  // Read the current code inside the transaction so simultaneous clicks share one invite.
  const newCode = createId();
  return runTransaction(db, async (transaction) => {
    const current = await transaction.get(workspaceRef);
    if (!current.exists()) throw new Error('Розділ не знайдено.');
    const data = current.data() as Partial<Workspace>;
    const code = data.inviteCode || newCode;
    const inviteRef = doc(db, 'invites', code);
    const invite = await transaction.get(inviteRef);
    if (invite.exists()) {
      if (invite.data().workspaceId !== workspace.id) {
        throw new Error('Код запрошення вже використовується іншим розділом.');
      }
    } else {
      transaction.set(inviteRef, {
        workspaceId: workspace.id,
        workspaceName: data.name || workspace.name,
        createdBy,
        createdAt: new Date().toISOString(),
      });
    }
    if (!data.inviteCode) {
      transaction.update(workspaceRef, { inviteCode: code });
    }
    return code;
  });
}

export async function acceptWorkspaceInvite(
  db: Firestore,
  code: string,
  member: WorkspaceMember,
): Promise<{ workspaceId: string; workspaceName: string }> {
  const inviteSnap = await getDoc(doc(db, 'invites', code));
  if (!inviteSnap.exists()) {
    throw new Error('Запрошення не знайдено або воно вже недійсне.');
  }
  const data = inviteSnap.data() as { workspaceId: string; workspaceName?: string };
  await updateDoc(doc(db, 'workspaces', data.workspaceId), {
    memberIds: arrayUnion(member.uid),
    [`members.${member.uid}`]: member,
    joinCode: code,
  });
  return {
    workspaceId: data.workspaceId,
    workspaceName: data.workspaceName ?? 'Спільний розділ',
  };
}

export async function removeCloudWorkspaceMember(
  db: Firestore,
  workspaceId: string,
  memberUid: string,
): Promise<void> {
  await updateDoc(doc(db, 'workspaces', workspaceId), {
    memberIds: arrayRemove(memberUid),
    [`members.${memberUid}`]: deleteField(),
  });
}

/**
 * One-time migration of legacy `/users/{uid}/workspaces` & `/users/{uid}/cards` into
 * top-level `/workspaces/{id}/cards/{cardId}` so existing users keep all data.
 */
const migrationsInFlight = new Map<string, Promise<void>>();

async function runLegacyMigration(
  db: Firestore,
  member: WorkspaceMember,
): Promise<void> {
  const migrationFlagKey = `mindcards_migrated_v2_${member.uid}`;
  if (typeof localStorage !== 'undefined' && localStorage.getItem(migrationFlagKey)) return;

  // If the user already has top-level workspaces, skip legacy migration so deleted workspaces never resurrect.
  const existingSnap = await getDocs(
    query(collection(db, 'workspaces'), where('memberIds', 'array-contains', member.uid)),
  );
  if (!existingSnap.empty) {
    localStorage?.setItem(migrationFlagKey, '1');
    return;
  }

  const [legacyWsSnap, legacyCardsSnap] = await Promise.all([
    getDocs(collection(db, 'users', member.uid, 'workspaces')),
    getDocs(collection(db, 'users', member.uid, 'cards')),
  ]);

  const wsIdMap = new Map<string, string>();
  const mapWsId = (rawId: string) => {
    if (rawId === 'default-workspace') return defaultWorkspaceIdForUser(member.uid);
    return rawId;
  };

  const legacyWorkspaces: Workspace[] = [];
  for (const d of legacyWsSnap.docs) {
    const data = d.data() as Partial<Workspace>;
    const newId = mapWsId(d.id);
    wsIdMap.set(d.id, newId);
    legacyWorkspaces.push(
      normalizeWorkspace(
        { ...data, id: newId, userId: member.uid, memberIds: [member.uid], members: { [member.uid]: member } },
        newId,
        member.uid,
      ),
    );
  }

  // Also check workspace-meta-* docs stored inside legacy cards collection
  const legacyCards: CardItem[] = [];
  for (const d of legacyCardsSnap.docs) {
    const raw = d.data() as Record<string, unknown>;
    if (raw.kind === 'workspace') {
      const origId = String(raw.workspaceId ?? d.id);
      const newId = mapWsId(origId);
      wsIdMap.set(origId, newId);
      if (!legacyWorkspaces.some((w) => w.id === newId)) {
        legacyWorkspaces.push(
          normalizeWorkspace(
            {
              id: newId,
              name: String(raw.name ?? 'Новий розділ'),
              createdAt: String(raw.createdAt ?? new Date().toISOString()),
              userId: member.uid,
              memberIds: [member.uid],
              members: { [member.uid]: member },
            },
            newId,
            member.uid,
          ),
        );
      }
      continue;
    }
    const card = normalizeCard(raw as Partial<CardItem>, d.id, 'default-workspace');
    const mappedWsId = wsIdMap.get(card.workspaceId) ?? mapWsId(card.workspaceId);
    legacyCards.push({ ...card, workspaceId: mappedWsId, userId: card.userId || member.uid });
  }

  if (legacyWorkspaces.length === 0 && legacyCards.length === 0) {
    localStorage?.setItem(migrationFlagKey, '1');
    return;
  }

  // Ensure default workspace exists if cards reference it
  const defaultId = defaultWorkspaceIdForUser(member.uid);
  if (
    legacyCards.some((c) => c.workspaceId === defaultId) &&
    !legacyWorkspaces.some((w) => w.id === defaultId)
  ) {
    legacyWorkspaces.push(createDefaultWorkspace(member));
  }

  const batch = writeBatch(db);
  for (const ws of legacyWorkspaces) {
    batch.set(doc(db, 'workspaces', ws.id), ws, { merge: true });
  }
  await batch.commit();

  for (let i = 0; i < legacyCards.length; i += 400) {
    const cardBatch = writeBatch(db);
    for (const card of legacyCards.slice(i, i + 400)) {
      cardBatch.set(doc(db, 'workspaces', card.workspaceId, 'cards', card.id), card, { merge: true });
    }
    await cardBatch.commit();
  }

  localStorage?.setItem(migrationFlagKey, '1');
}

export function migrateLegacyUserData(db: Firestore, member: WorkspaceMember): Promise<void> {
  const existing = migrationsInFlight.get(member.uid);
  if (existing) return existing;
  const migration = runLegacyMigration(db, member).finally(() => migrationsInFlight.delete(member.uid));
  migrationsInFlight.set(member.uid, migration);
  return migration;
}
