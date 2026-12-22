import type { TaskStatusEvent } from '../types/card';

interface TaskStatus {
  isCompleted: boolean;
  completedAt?: string | null;
  completedBy?: string | null;
  statusHistory?: TaskStatusEvent[];
}

export function taskHistory(task: TaskStatus): TaskStatusEvent[] {
  if (task.statusHistory?.length) return task.statusHistory;
  if (task.isCompleted || task.completedAt) {
    return [{ status: 'completed', at: task.completedAt ?? null, by: task.completedBy ?? null }];
  }
  return [];
}

export function setTaskCompletion<T extends TaskStatus>(task: T, completed: boolean, userId: string | null): T {
  if (task.isCompleted === completed) return task;
  const at = new Date().toISOString();
  return {
    ...task,
    isCompleted: completed,
    completedAt: completed ? at : task.completedAt ?? null,
    completedBy: completed ? userId : task.completedBy ?? null,
    statusHistory: [...taskHistory(task), { status: completed ? 'completed' : 'active', at, by: userId }],
  };
}
