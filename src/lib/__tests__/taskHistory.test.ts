import { describe, expect, it } from 'vitest';
import { setTaskCompletion, taskHistory } from '../taskHistory';

describe('task status history', () => {
  it('records completion and restoration without losing the task', () => {
    const task = { id: 't', isCompleted: false };
    const done = setTaskCompletion(task, true, 'alice');
    const restored = setTaskCompletion(done, false, 'bob');
    expect(restored.isCompleted).toBe(false);
    expect(taskHistory(restored).map(event => [event.status, event.by]))
      .toEqual([['completed', 'alice'], ['active', 'bob']]);
    expect(taskHistory(setTaskCompletion(restored, true, 'alice'))).toHaveLength(3);
  });
  it('preserves legacy completed tasks without inventing a completion date', () => {
    const restored = setTaskCompletion({ isCompleted: true }, false, 'alice');
    expect(taskHistory(restored)[0]).toEqual({ status: 'completed', at: null, by: null });
  });
});
