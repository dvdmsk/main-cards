import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection, deleteDoc, doc, onSnapshot, query, setDoc, where,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { createId } from '../lib/tree';
import type { Workspace } from '../types/card';

const LOCAL_WORKSPACES_KEY = 'mindcards_local_workspaces_v1';
const META_PREFIX = 'workspace-meta-';
export const DEFAULT_WORKSPACE_ID = 'default-workspace';

function createDefaultWorkspace(userId: string): Workspace {
  return { id: DEFAULT_WORKSPACE_ID, userId, name: 'Основний простір', createdAt: new Date().toISOString() };
}

function loadLocalWorkspaces(): Workspace[] {
  try {
    const raw = localStorage.getItem(LOCAL_WORKSPACES_KEY);
    const parsed = raw ? JSON.parse(raw) as Workspace[] : [];
    if (Array.isArray(parsed) && parsed.length) return parsed;
    const initial = [createDefaultWorkspace('local-demo')];
    localStorage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(initial));
    return initial;
  } catch {
    return [createDefaultWorkspace('local-demo')];
  }
}

function saveLocalWorkspaces(list: Workspace[]) {
  try { localStorage.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(list)); } catch { /* Storage unavailable */ }
}

type StorageMode = 'workspaces' | 'cards';

export function useWorkspaces(userId: string | null) {
  const useCloud = isFirebaseConfigured && Boolean(db) && Boolean(userId);
  const [workspaces, setWorkspaces] = useState<Workspace[]>(() => isFirebaseConfigured ? [] : loadLocalWorkspaces());
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<StorageMode>('workspaces');
  const pending = useRef(new Map<string, Workspace>());

  useEffect(() => {
    pending.current.clear();
    setMode('workspaces');
    setError(null);
    setWorkspaces(useCloud ? [] : loadLocalWorkspaces());
  }, [useCloud, userId]);

  useEffect(() => {
    if (!useCloud || !db || !userId) { setLoading(false); return; }
    setLoading(true);
    const col = collection(db, 'users', userId, mode === 'cards' ? 'cards' : 'workspaces');
    const source = mode === 'cards' ? query(col, where('kind', '==', 'workspace')) : col;
    const unsub = onSnapshot(source, (snapshot) => {
      const list = snapshot.docs.map((item) => {
        const data = item.data();
        return { id: mode === 'cards' ? String(data.workspaceId) : item.id,
          userId, name: String(data.name ?? 'Новий простір'),
          createdAt: String(data.createdAt ?? '') } satisfies Workspace;
      });
      const ids = new Set(list.map((workspace) => workspace.id));
      const combined = [...list, ...Array.from(pending.current.values()).filter((workspace) => !ids.has(workspace.id))];
      if (!combined.length) {
        const def = createDefaultWorkspace(userId);
        setWorkspaces([def]);
        const ref = mode === 'cards'
          ? doc(db!, 'users', userId, 'cards', META_PREFIX + def.id)
          : doc(db!, 'users', userId, 'workspaces', def.id);
        void setDoc(ref, mode === 'cards' ? { ...def, workspaceId: def.id, kind: 'workspace' } : def)
          .catch(() => setError('Не вдалося зберегти основний простір у Firebase.'));
      } else {
        setWorkspaces(combined.sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
      }
      setError(null);
      setLoading(false);
    }, (cause) => {
      if (mode === 'workspaces' && cause.code === 'permission-denied') {
        // Older deployments may only allow access to the cards collection.
        setMode('cards');
        return;
      }
      setError('Не вдалося завантажити простори з Firebase. Перевірте правила доступу Firestore.');
      setLoading(false);
    });
    return unsub;
  }, [useCloud, userId, mode]);

  const workspaceRef = useCallback((id: string) => {
    if (!db || !userId) throw new Error('Firebase unavailable');
    return mode === 'cards'
      ? doc(db, 'users', userId, 'cards', META_PREFIX + id)
      : doc(db, 'users', userId, 'workspaces', id);
  }, [mode, userId]);

  const writeWorkspace = useCallback((workspace: Workspace) => {
    return setDoc(workspaceRef(workspace.id), mode === 'cards'
      ? { ...workspace, workspaceId: workspace.id, kind: 'workspace' } : workspace);
  }, [mode, workspaceRef]);

  const addWorkspace = useCallback(async (name: string, onCreated?: (workspace: Workspace) => void) => {
    const ws: Workspace = { id: createId(), userId: userId ?? 'local-demo',
      name: name.trim() || 'Новий простір', createdAt: new Date().toISOString() };
    if (useCloud) {
      pending.current.set(ws.id, ws);
      setWorkspaces((prev) => [...prev.filter((item) => item.id !== ws.id), ws]);
      onCreated?.(ws);
      try { await writeWorkspace(ws); setError(null); }
      catch (cause) {
        setWorkspaces((prev) => prev.filter((item) => item.id !== ws.id));
        setError('Не вдалося зберегти простір у Firebase.');
        throw cause;
      } finally { pending.current.delete(ws.id); }
    } else {
      setWorkspaces((prev) => { const next = [...prev, ws]; saveLocalWorkspaces(next); return next; });
      onCreated?.(ws);
    }
    return ws;
  }, [useCloud, userId, writeWorkspace]);

  const renameWorkspace = useCallback(async (id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const previous = workspaces.find((workspace) => workspace.id === id);
    if (!previous) throw new Error('Workspace not found');
    const updated = { ...previous, name: trimmed };
    setWorkspaces((list) => {
      const next = list.map((item) => item.id === id ? updated : item);
      if (!useCloud) saveLocalWorkspaces(next);
      return next;
    });
    if (useCloud) {
      try { await writeWorkspace(updated); setError(null); }
      catch (cause) {
        setWorkspaces((list) => list.map((item) => item.id === id ? previous : item));
        throw cause;
      }
    }
  }, [useCloud, workspaces, writeWorkspace]);

  const deleteWorkspace = useCallback(async (id: string) => {
    if (useCloud) await deleteDoc(workspaceRef(id));
    else setWorkspaces((prev) => { const next = prev.filter((item) => item.id !== id); saveLocalWorkspaces(next); return next; });
  }, [useCloud, workspaceRef]);

  return { workspaces, loading, error, addWorkspace, renameWorkspace, deleteWorkspace };
}
