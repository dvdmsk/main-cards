import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { readJsonStorage, writeJsonStorage } from '../lib/storage';
import { createId } from '../lib/tree';
import type { TaskStatusEvent } from '../types/card';

export interface StandaloneTask {
  createdAt?: string;
  id: string;
  workspaceId: string;
  text: string;
  isCompleted: boolean;
  statusHistory?: TaskStatusEvent[];
  completedAt?: string | null;
  completedBy?: string | null;
  assigneeId?: string | null;
  dueAt?: string;
}

export function useStandaloneTasks(workspaceId: string | undefined, userId: string | null, enabled = true) {
  const [tasks, setTasks] = useState<StandaloneTask[]>([]);
  const [error, setError] = useState('');
  const cloud = Boolean(isFirebaseConfigured && db && userId);
  useEffect(() => {
    setTasks([]);
    setError('');
    if (!workspaceId || !enabled) return;
    if (!cloud || !db) {
      setTasks(readJsonStorage<StandaloneTask[]>('mindcards_standalone_' + workspaceId, () => []));
      return;
    }
    return onSnapshot(collection(db, 'workspaces', workspaceId, 'tasks'), snapshot => {
      setTasks(snapshot.docs.map(item => ({ ...item.data(), id: item.id, workspaceId } as StandaloneTask)));
      setError('');
    }, () => setError('Не вдалося завантажити задачі.'));
  }, [workspaceId, userId, cloud, enabled]);

  async function save(task: StandaloneTask) {
    if (!workspaceId || task.workspaceId !== workspaceId) return;
    if (cloud && db) await setDoc(doc(db, 'workspaces', workspaceId, 'tasks', task.id), task);
    else {
      const next = [...tasks.filter(t => t.id !== task.id), task];
      writeJsonStorage('mindcards_standalone_' + workspaceId, next);
      setTasks(next);
    }
  }
  async function remove(id: string) {
    if (!workspaceId) return;
    if (cloud && db) await deleteDoc(doc(db, 'workspaces', workspaceId, 'tasks', id));
    else {
      const next = tasks.filter(t => t.id !== id);
      writeJsonStorage('mindcards_standalone_' + workspaceId, next);
      setTasks(next);
    }
  }
  async function add(text: string) {
    if (workspaceId && text.trim()) await save({
      id: createId(), workspaceId, text: text.trim(), isCompleted: false, createdAt: new Date().toISOString(),
    });
  }
  return { tasks: tasks.filter(task => task.workspaceId === workspaceId), error, add, save, remove };
}
