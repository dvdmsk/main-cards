import { describe, expect, it } from 'vitest';
import { canCompleteInOrder, moveTodo } from '../todoOrder';

describe('task order', () => {
  const todos = ['a', 'b', 'c'].map(id => ({ id, isCompleted: false }));
  it('moves tasks without changing their IDs', () => {
    expect(moveTodo(todos, 'a', 'c').map(todo => todo.id)).toEqual(['b', 'c', 'a']);
    expect(moveTodo(todos, 'missing', 'a')).toBe(todos);
  });
  it('only allows the first incomplete task', () => {
    expect(canCompleteInOrder(todos, 'a')).toBe(true);
    expect(canCompleteInOrder(todos, 'b')).toBe(false);
  });
});
