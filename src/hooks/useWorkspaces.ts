import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { createId } from '../lib/tree';
import type { Workspace } from '../types/card';

const LOCAL_WORKSPACES_KEY = 'mindcards_local_workspaces_v1';
export const DEFAULT_WORKSPACE_ID = 'default-workspace';

function createDefaultWorkspace(userId: string): Workspace {
  return {
    id: DEFAULT_WORKSPACE_ID,
    userId,
    name: 'Основний простір',
    createdAt: new Date().toISOString(),
  };
}

function loadLocalWorkspaces(): Workspace[] {
  try {
    const raw = localStorage.getItem(LOCAL_WORKSPACES_KEY);
    if (!raw) {
      const initial = [createDefaultWorkspace('local-demo')];
      localStorage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Workspace[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return [createDefaultWorkspace('local-demo')];
  } catch {
    return [createDefaultWorkspace('local-demo')];
  }
}

function saveLocalWorkspaces(list: Workspace[]) {
  try {
    localStorage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function useWorkspaces(userId: string | null) {
  const useCloud = isFirebaseConfigured && Boolean(db) && Boolean(userId);
  const [workspaces, setWorkspaces] = useState<Workspace[]>(() =>
    isFirebaseConfigured ? [] : loadLocalWorkspaces(),
  );
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  useEffect(() => {
    if (!useCloud || !db || !userId) {
      setWorkspaces(loadLocalWorkspaces());
      setLoading(false);
      return;
    }

    setLoading(true);
    const colRef = collection(db, 'users', userId, 'workspaces');
    const unsub = onSnapshot(
      colRef,
      (snapshot) => {
        const list: Workspace[] = snapshot.docs
          .map((d) => ({ ...(d.data() as Workspace), id: d.id }))
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

        if (list.length === 0) {
          const def = createDefaultWorkspace(userId);
          setWorkspaces([def]);
          // Create default workspace in cloud lazily (ignore errors if rules aren't updated yet)
          setDoc(doc(db!, 'users', userId, 'workspaces', def.id), def).catch(
            () => undefined,
          );
        } else {
          setWorkspaces(list);
        }
        setLoading(false);
      },
      () => {
        // Fallback if Firestore rules haven't added workspaces yet
        setWorkspaces([createDefaultWorkspace(userId)]);
        setLoading(false);
      },
    );

    return () => unsub();
  }, [useCloud, userId]);

  const addWorkspace = useCallback(
    async (name: string): Promise<Workspace> => {
      const ws: Workspace = {
        id: createId(),
        userId: userId ?? 'local-demo',
        name: name.trim() || 'Новий простір',
        createdAt: new Date().toISOString(),
      };

      if (useCloud && db && userId) {
        try {
          await setDoc(doc(db, 'users', userId, 'workspaces', ws.id), ws);
        } catch {
          // If rules not published yet, still keep in local state so UI works
          setWorkspaces((prev) => [...prev, ws]);
        }
      } else {
        setWorkspaces((prev) => {
          const next = [...prev, ws];
          saveLocalWorkspaces(next);
          return next;
        });
      }
      return ws;
    },
    [useCloud, userId],
  );

  const renameWorkspace = useCallback(
    async (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      if (useCloud && db && userId) {
        await updateDoc(doc(db, 'users', userId, 'workspaces', id), {
          name: trimmed,
        }).catch(() => undefined);
      } else {
        setWorkspaces((prev) => {
          const next = prev.map((w) => (w.id === id ? { ...w, name: trimmed } : w));
          saveLocalWorkspaces(next);
          return next;
        });
      }
    },
    [useCloud, userId],
  );

  const deleteWorkspace = useCallback(
    async (id: string) => {
      if (workspaces.length <= 1) return;
      if (useCloud && db && userId) {
        await deleteDoc(doc(db, 'users', userId, 'workspaces', id)).catch(
          () => undefined,
        );
      } else {
        setWorkspaces((prev) => {
          const next = prev.filter((w) => w.id !== id);
          saveLocalWorkspaces(next);
          return next;
        });
      }
    },
    [useCloud, userId, workspaces.length],
  );

  return {
    workspaces,
    loading,
    addWorkspace,
    renameWorkspace,
    deleteWorkspace,
  };
}
