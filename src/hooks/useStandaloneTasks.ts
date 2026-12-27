import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, setDoc, writeBatch } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { readJsonStorage, writeJsonStorage } from '../lib/storage';
import { createId } from '../lib/tree';
import type { CardImage, CardPosition, TaskStatusEvent } from '../types/card';

export interface StandaloneTask {
  graphPosition?: CardPosition;
  attachmentKey?: string;
  reminderOrigin?: { cardId: string; todoId: string };
  createdAt?: string;
  sortOrder?: number;
  pinned?: boolean;
  id: string;
  workspaceId: string;
  text: string;
  description?: string;
  descriptionImages?: CardImage[];
  isCompleted: boolean;
  statusHistory?: TaskStatusEvent[];
  completedAt?: string | null;
  completedBy?: string | null;
  assigneeId?: string | null;
  dueAt?: string;
  plannedDate?: string | null;
  noteId?: string | null;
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
  async function addMany(texts: string[], plannedDate?: string | null) {
    if (!workspaceId) throw new Error('Розділ не вибрано.');
    const createdAt = new Date().toISOString();
    const additions: StandaloneTask[] = texts.map(text => text.trim()).filter(Boolean).map(text => ({
      id: createId(), workspaceId, text, isCompleted: false, createdAt,
      ...(plannedDate ? { plannedDate } : {}),
    }));
    if (!additions.length) return;
    if (cloud && db) {
      for (let i = 0; i < additions.length; i += 450) {
        const batch = writeBatch(db);
        additions.slice(i, i + 450).forEach(task => batch.set(doc(db!, 'workspaces', workspaceId, 'tasks', task.id), task));
        await batch.commit();
      }
    } else {
      const next = [...tasks, ...additions];
      writeJsonStorage('mindcards_standalone_' + workspaceId, next);
      setTasks(next);
    }
  }
  async function add(text: string, plannedDate?: string | null) {
    await addMany([text], plannedDate);
  }
  return { tasks: tasks.filter(task => task.workspaceId === workspaceId), error, add, addMany, save, remove };
}
