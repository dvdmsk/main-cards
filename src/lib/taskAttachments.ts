import { collection, doc, getDocs, onSnapshot, query, setDoc, where, writeBatch } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import { readJsonStorage } from './storage';
import { createId } from './tree';

export interface TaskAttachment {
  id: string;
  taskKey: string;
  name: string;
  kind: 'text' | 'file';
  content: string;
  mime?: string;
  createdAt: string;
  chunkCount?: number;
}

export const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024;
export const MAX_ATTACHMENT_TEXT = 20000;
// Keep each Firestore document comfortably below its 1 MiB limit.
export const ATTACHMENT_CHUNK_SIZE = 700000;
export const taskAttachmentKey = (id: string, cardId?: string) =>
  cardId ? 'card:' + cardId + ':' + id : 'task:' + id;

export function splitAttachmentContent(content: string): string[] {
  const chunks: string[] = [];
  for (let offset = 0; offset < content.length; offset += ATTACHMENT_CHUNK_SIZE) {
    chunks.push(content.slice(offset, offset + ATTACHMENT_CHUNK_SIZE));
  }
  return chunks;
}

export function readAttachmentFile(file: File): Promise<string> {
  if (file.size > MAX_ATTACHMENT_BYTES) return Promise.reject(new Error('Файл має бути не більшим за 3 МБ.'));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Не вдалося прочитати файл.'));
    reader.readAsDataURL(file);
  });
}

const cloudEnabled = () => Boolean(isFirebaseConfigured && db);
const localKey = (workspaceId: string) => 'mindcards_task_attachments_v1_' + workspaceId;

export function subscribeTaskAttachments(workspaceId: string, taskKey: string,
  onData: (items: TaskAttachment[]) => void, onError: (cause: unknown) => void) {
  if (cloudEnabled() && db) {
    return onSnapshot(query(collection(db, 'workspaces', workspaceId, 'taskAttachments'), where('taskKey', '==', taskKey)),
      snapshot => onData(snapshot.docs.map(item => ({ ...item.data(), id: item.id } as TaskAttachment))), onError);
  }
  const refresh = () => onData(readJsonStorage<TaskAttachment[]>(localKey(workspaceId), () => []).filter(item => item.taskKey === taskKey));
  refresh();
  window.addEventListener('mindcards-attachments-changed', refresh);
  return () => window.removeEventListener('mindcards-attachments-changed', refresh);
}

export async function addTaskAttachment(workspaceId: string, item: Omit<TaskAttachment, 'id' | 'createdAt' | 'chunkCount'>) {
  const attachment: TaskAttachment = { ...item, id: createId(), createdAt: new Date().toISOString() };
  if (cloudEnabled() && db) {
    const ref = doc(db, 'workspaces', workspaceId, 'taskAttachments', attachment.id);
    if (item.kind === 'file') {
      const chunks = splitAttachmentContent(item.content);
      const batch = writeBatch(db);
      const manifest = { ...attachment, content: '', chunkCount: chunks.length };
      batch.set(ref, manifest);
      chunks.forEach((content, index) => batch.set(doc(ref, 'chunks', String(index).padStart(2, '0')), { content }));
      await batch.commit();
      return manifest;
    }
    await setDoc(ref, attachment);
  } else {
    const items = readJsonStorage<TaskAttachment[]>(localKey(workspaceId), () => []);
    try {
      localStorage.setItem(localKey(workspaceId), JSON.stringify([...items, attachment]));
    } catch { throw new Error('Недостатньо місця в локальному сховищі.'); }
    window.dispatchEvent(new Event('mindcards-attachments-changed'));
  }
  return attachment;
}

export async function loadAttachmentContent(workspaceId: string, item: TaskAttachment): Promise<string> {
  if (!item.chunkCount) return item.content;
  if (!db) throw new Error('Хмарне сховище недоступне.');
  const snapshot = await getDocs(collection(db, 'workspaces', workspaceId, 'taskAttachments', item.id, 'chunks'));
  const chunks = snapshot.docs.sort((a, b) => a.id.localeCompare(b.id));
  if (chunks.length !== item.chunkCount || chunks.some((chunk, index) => chunk.id !== String(index).padStart(2, '0'))) {
    throw new Error('Не вдалося завантажити всі частини файлу.');
  }
  return chunks.map(chunk => String(chunk.data().content)).join('');
}

export async function removeTaskAttachment(workspaceId: string, item: TaskAttachment) {
  if (cloudEnabled() && db) {
    const ref = doc(db, 'workspaces', workspaceId, 'taskAttachments', item.id);
    const batch = writeBatch(db);
    for (let index = 0; index < (item.chunkCount ?? 0); index++) {
      batch.delete(doc(ref, 'chunks', String(index).padStart(2, '0')));
    }
    batch.delete(ref);
    await batch.commit();
  } else {
    const items = readJsonStorage<TaskAttachment[]>(localKey(workspaceId), () => []);
    localStorage.setItem(localKey(workspaceId), JSON.stringify(items.filter(entry => entry.id !== item.id)));
    window.dispatchEvent(new Event('mindcards-attachments-changed'));
  }
}

export function attachmentBlob(dataUrl: string): Blob {
  const match = /^data:([^;,]*)(?:;base64),([A-Za-z0-9+/=]*)$/.exec(dataUrl);
  if (!match) throw new Error('Некоректний файл.');
  const bytes = Uint8Array.from(atob(match[2]), char => char.charCodeAt(0));
  return new Blob([bytes], { type: match[1] || 'application/octet-stream' });
}

/** Preserve the attachment collection when a note task becomes standalone. */
export function standaloneAttachmentKey(task: { id: string; attachmentKey?: string }): string {
  return task.attachmentKey ?? taskAttachmentKey(task.id);
}
