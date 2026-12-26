import { doc, runTransaction } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import { createId } from './tree';
import { taskAttachmentKey } from './taskAttachments';
import type { CardItem, TodoItem } from '../types/card';
import type { StandaloneTask } from '../hooks/useStandaloneTasks';

export function detachedTask(card: CardItem, todo: TodoItem, id = createId()): StandaloneTask {
  return {
    ...todo, id, workspaceId: card.workspaceId, noteId: null,
    attachmentKey: taskAttachmentKey(todo.id, card.id),
    reminderOrigin: { cardId: card.id, todoId: todo.id },
  };
}

/** Move the task and remove its old copy in one Firestore batch. */
export async function detachNoteTask(
  card: CardItem, todoId: string, userId: string | null,
  saveTask: (task: StandaloneTask) => Promise<void>,
  removeTask: (id: string) => Promise<void>,
  updateCard: (id: string, patch: Partial<CardItem>) => Promise<void>,
) {
  const todo = card.todos.find(item => item.id === todoId);
  if (!todo) throw new Error('Задачу не знайдено.');
  const task = detachedTask(card, todo);
  const todos = card.todos.filter(item => item.id !== todoId);
  if (isFirebaseConfigured && db && userId) {
    const database = db;
    await runTransaction(database, async transaction => {
      const cardRef = doc(database, 'workspaces', card.workspaceId, 'cards', card.id);
      const snapshot = await transaction.get(cardRef);
      if (!snapshot.exists()) throw new Error('Нотатку не знайдено.');
      const current = snapshot.data() as CardItem;
      const currentTodo = current.todos.find(item => item.id === todoId);
      if (!currentTodo) throw new Error('Задачу вже від’єднано або видалено.');
      transaction.set(doc(database, 'workspaces', card.workspaceId, 'tasks', task.id), detachedTask(current, currentTodo, task.id));
      transaction.update(cardRef, { todos: current.todos.filter(item => item.id !== todoId), updatedAt: new Date().toISOString() });
    });
  } else {
    await saveTask(task);
    try { await updateCard(card.id, { todos }); }
    catch (error) { await removeTask(task.id); throw error; }
  }
}
