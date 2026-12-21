export function moveTodo<T extends { id: string }>(todos: T[], fromId: string, toId: string): T[] {
  const from = todos.findIndex(todo => todo.id === fromId);
  const to = todos.findIndex(todo => todo.id === toId);
  if (from < 0 || to < 0 || from === to) return todos;
  const next = [...todos];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function canCompleteInOrder(todos: { id: string; isCompleted: boolean }[], id: string) {
  return todos.find(todo => !todo.isCompleted)?.id === id;
}
