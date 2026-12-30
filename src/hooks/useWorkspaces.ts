import { useCallback, useEffect, useRef, useState } from 'react';
import { auth, db, isFirebaseConfigured } from '../lib/firebase';
import {
  acceptWorkspaceInvite,
  createDefaultWorkspace,
  createWorkspaceInvite,
  deleteCloudWorkspace,
  loadLocalWorkspaces,
  migrateLegacyUserData,
  removeCloudWorkspaceMember,
  saveLocalWorkspaces,
  subscribeCloudWorkspaces,
  writeCloudWorkspace,
} from '../lib/repositories/workspaceRepository';
import { createId } from '../lib/tree';
import type { Workspace, WorkspaceMember, WorkspaceAppearance } from '../types/card';

export const DEFAULT_WORKSPACE_ID = 'default-workspace';

export function useWorkspaces(member: WorkspaceMember | null) {
  const userId = member?.uid ?? null;
  const useCloud = isFirebaseConfigured && Boolean(db) && Boolean(userId);
  const [workspaces, setWorkspaces] = useState<Workspace[]>(() =>
    isFirebaseConfigured ? [] : loadLocalWorkspaces(),
  );
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [loadedScope, setLoadedScope] = useState<string | null>(isFirebaseConfigured ? null : 'local');
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(new Map<string, Workspace>());
  const memberRef = useRef(member);
  memberRef.current = member;

  useEffect(() => {
    setLoadedScope(useCloud ? null : 'local');
    pending.current.clear();
    setError(null);
    setWorkspaces(useCloud ? [] : loadLocalWorkspaces());
  }, [useCloud, userId]);

  useEffect(() => {
    if (!useCloud || !db || !userId || !memberRef.current) {
      setLoading(false);
      return;
    }
    const currentMember = memberRef.current;
    let active = true;
    let unsub: (() => void) | undefined;
    let refreshedToken = false;
    setLoading(true);

    void migrateLegacyUserData(db, currentMember)
      .catch(() => undefined)
      .finally(() => {
        if (!active || !db) return;
        const subscribe = () => {
        if (!active || !db) return;
        unsub = subscribeCloudWorkspaces(
          db,
          userId,
          (list) => {
            const ids = new Set(list.map((w) => w.id));
            const combined = [
              ...list,
              ...Array.from(pending.current.values()).filter((w) => !ids.has(w.id)),
            ];
            if (!combined.length) {
              const def = createDefaultWorkspace(currentMember);
              setWorkspaces([def]);
              void writeCloudWorkspace(db!, def).catch(() =>
                setError('Не вдалося зберегти основний розділ у Firebase.'),
              );
            } else {
              setWorkspaces(combined.sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
            }
            setError(null);
            setLoadedScope(userId);
            setLoading(false);
          },
          (cause) => {
            console.error('Workspaces load error:', cause);
            const code = typeof cause === 'object' && cause && 'code' in cause ? String(cause.code) : '';
            if (code === 'permission-denied' && !refreshedToken && auth?.currentUser?.uid === userId) {
              refreshedToken = true;
              const currentUser = auth.currentUser;
              void currentUser.getIdToken(true).then(() => {
                if (!active || auth?.currentUser?.uid !== userId) return;
                unsub?.();
                subscribe();
              }).catch(() => {
                if (active) {
                  setError('Не вдалося оновити сесію. Увійди знову.');
                  setLoading(false);
                }
              });
              return;
            }
            setError(
              code === 'permission-denied'
                ? 'Немає доступу до колекції workspaces у Firestore. Опублікуй оновлений файл firestore.rules у Firebase Console.'
                : `Не вдалося завантажити розділи з Firebase (${code || 'unknown'}).`,
            );
            setLoading(false);
          },
        );
        };
        subscribe();
      });

    return () => {
      active = false;
      unsub?.();
    };
  }, [useCloud, userId]);

  const addWorkspace = useCallback(
    async (name: string, onCreated?: (workspace: Workspace) => void, appearance?: WorkspaceAppearance) => {
      const currentMember: WorkspaceMember = memberRef.current ?? {
        uid: 'local-demo',
        displayName: 'Локальний користувач',
      };
      const ws: Workspace = {
        id: createId(),
        userId: currentMember.uid,
        name: name.trim() || 'Нова майстерня',
        ...(appearance ? { appearance } : {}),
        createdAt: new Date().toISOString(),
        memberIds: [currentMember.uid],
        members: { [currentMember.uid]: currentMember },
      };
      if (useCloud && db) {
        pending.current.set(ws.id, ws);
        try {
          await writeCloudWorkspace(db, ws);
          setWorkspaces((prev) => [...prev.filter((item) => item.id !== ws.id), ws]);
          onCreated?.(ws);
          setError(null);
        } catch (cause) {
          setWorkspaces((prev) => prev.filter((item) => item.id !== ws.id));
          setError('Не вдалося зберегти розділ у Firebase.');
          throw cause;
        } finally {
          pending.current.delete(ws.id);
        }
      } else {
        setWorkspaces((prev) => {
          const next = [...prev, ws];
          saveLocalWorkspaces(next);
          return next;
        });
        onCreated?.(ws);
      }
      return ws;
    },
    [useCloud],
  );

  const renameWorkspace = useCallback(
    async (id: string, name: string, appearance?: WorkspaceAppearance) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const previous = workspaces.find((workspace) => workspace.id === id);
      if (!previous) throw new Error('Workspace not found');
      const updated = { ...previous, name: trimmed, ...(appearance ? { appearance } : {}) };
      setWorkspaces((list) => {
        const next = list.map((item) => (item.id === id ? updated : item));
        if (!useCloud) saveLocalWorkspaces(next);
        return next;
      });
      if (useCloud && db) {
        try {
          await writeCloudWorkspace(db, updated);
          setError(null);
        } catch (cause) {
          setWorkspaces((list) => list.map((item) => (item.id === id ? previous : item)));
          throw cause;
        }
      }
    },
    [useCloud, workspaces],
  );

  const deleteWorkspace = useCallback(
    async (id: string) => {
      if (useCloud && db) {
        await deleteCloudWorkspace(db, id, userId);
        setWorkspaces((prev) => prev.filter((item) => item.id !== id));
      } else {
        setWorkspaces((prev) => {
          const next = prev.filter((item) => item.id !== id);
          saveLocalWorkspaces(next);
          return next;
        });
      }
    },
    [useCloud, userId],
  );

  const createInviteLink = useCallback(
    async (workspaceId: string): Promise<string> => {
      if (!useCloud || !db || !userId) {
        throw new Error('Для спільних розділів потрібно увійти через Google.');
      }
      const ws = workspaces.find((w) => w.id === workspaceId);
      if (!ws) throw new Error('Розділ не знайдено');
      const code = await createWorkspaceInvite(db, ws, userId);
      const isLocalHost =
        window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      const baseUrl = isLocalHost
        ? import.meta.env.VITE_PUBLIC_APP_URL?.trim() || window.location.origin
        : window.location.origin;
      const url = new URL('/', baseUrl);
      url.searchParams.set('invite', code);
      return url.toString();
    },
    [useCloud, userId, workspaces],
  );

  const joinByInvite = useCallback(
    async (code: string) => {
      if (!useCloud || !db || !memberRef.current) {
        throw new Error('Увійди через Google, щоб приєднатися до розділу.');
      }
      return acceptWorkspaceInvite(db, code, memberRef.current);
    },
    [useCloud],
  );

  const removeMember = useCallback(
    async (workspaceId: string, memberUid: string) => {
      if (!useCloud || !db) return;
      await removeCloudWorkspaceMember(db, workspaceId, memberUid);
    },
    [useCloud],
  );

  const leaveWorkspace = useCallback(async (id: string) => {
    const workspace = workspaces.find(item => item.id === id);
    if (!useCloud || !db || !userId || !workspace || workspace.userId === userId) {
      throw new Error('Не вдалося вийти з розділу.');
    }
    await removeCloudWorkspaceMember(db, id, userId);
  }, [useCloud, userId, workspaces]);

  return {
    workspaces,
    loadedScope,
    loading,
    error,
    addWorkspace,
    renameWorkspace,
    deleteWorkspace,
    createInviteLink,
    joinByInvite,
    removeMember,
    leaveWorkspace,
  };
}
