import { useState } from 'react';
import { Bell, CheckSquare, Plus, Square, X, Zap } from 'lucide-react';
import type { TaskStats, TodoItem, WorkspaceMember } from '../../types/card';
import { OptionPicker } from '../ui/OptionPicker';
import { TaskProgressBar } from '../ui/TaskProgressBar';

interface CardTodosSectionProps {
  todos: TodoItem[];
  stats: TaskStats;
  reminders: Record<string, number>;
  reminderError: string;
  members?: WorkspaceMember[];
  nudgingTodoId?: string | null;
  onAddTodo: (text: string) => void;
  onToggleTodo: (todoId: string) => void;
  onDeleteTodo: (todoId: string) => void;
  onOpenReminder: (todoId: string) => void;
  onAssignTodo?: (todoId: string, assigneeId: string | null) => void;
  onNudgeTodo?: (todo: TodoItem) => void;
}

export function CardTodosSection({
  todos,
  stats,
  reminders,
  reminderError,
  members = [],
  nudgingTodoId,
  onAddTodo,
  onToggleTodo,
  onDeleteTodo,
  onOpenReminder,
  onAssignTodo,
  onNudgeTodo,
}: CardTodosSectionProps) {
  const [newTodoText, setNewTodoText] = useState('');
  const isShared = members.length > 1;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newTodoText.trim();
    if (!text) return;
    onAddTodo(text);
    setNewTodoText('');
  };

  return (
    <section className="rounded-2xl border border-[#262d3d] bg-[#121620] p-4">
      <div className="mb-2.5 flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          To-Do задачі ({stats.completed}/{stats.total})
        </h4>
        {stats.total > 0 && (
          <span className="text-xs font-semibold text-emerald-400">{stats.percent}%</span>
        )}
      </div>

      {stats.total > 0 && <TaskProgressBar percent={stats.percent} className="mb-3 h-1.5 w-full" />}

      {reminderError && (
        <p role="alert" className="text-xs text-rose-400">
          {reminderError}
        </p>
      )}

      <div className="space-y-1.5">
        {todos.map((todo) => (
          <div
            key={todo.id}
            className="flex flex-wrap items-center gap-2 rounded-lg border border-[#262d3d]/70 bg-[#161b26] px-3 py-2 text-xs transition-colors hover:border-[#364056]"
          >
            <button
              type="button"
              aria-label={todo.isCompleted ? 'Позначити невиконаною' : 'Позначити виконаною'}
              onClick={() => onToggleTodo(todo.id)}
              className="shrink-0 text-slate-400 transition-colors hover:text-emerald-400"
            >
              {todo.isCompleted ? (
                <CheckSquare className="h-4 w-4 text-emerald-400" />
              ) : (
                <Square className="h-4 w-4" />
              )}
            </button>
            <span
              onClick={() => onToggleTodo(todo.id)}
              className={`min-w-0 flex-1 cursor-pointer select-none ${
                todo.isCompleted ? 'text-slate-500 line-through' : 'text-slate-200'
              }`}
            >
              {todo.text}
            </span>
            {isShared && onAssignTodo && (
              <OptionPicker label="Виконавець задачі" value={todo.assigneeId ?? ''}
                onChange={value => onAssignTodo(todo.id, value || null)}
                options={[{ value: '', label: 'Без виконавця' }, ...members.map(member => ({
                  value: member.uid, label: member.displayName, avatar: member.photoURL, person: true,
                }))]} className="max-w-[180px]" />
            )}
            {!todo.isCompleted && isShared && onNudgeTodo && (
              <button
                type="button"
                disabled={nudgingTodoId === todo.id}
                title="Штовхнути користувача зараз"
                aria-label="Штовхнути користувача зараз"
                onClick={() => onNudgeTodo(todo)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-300 transition-colors hover:bg-amber-500/20 disabled:opacity-40"
              >
                <Zap className="h-5 w-5" />
              </button>
            )}
            {!todo.isCompleted && (
              <button
                type="button"
                title="Запланувати нагадування"
                aria-label="Запланувати нагадування"
                onClick={() => onOpenReminder(todo.id)}
                className={
                  'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ' + (reminders[todo.id] ? 'bg-amber-500/10 text-amber-400' : 'text-slate-400 hover:bg-[#262d3d] hover:text-indigo-300')
                }
              >
                <Bell className="h-5 w-5" />
              </button>
            )}
            <button
              type="button"
              aria-label="Видалити задачу"
              onClick={() => onDeleteTodo(todo.id)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-500/10 hover:text-rose-400"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-2.5 flex gap-1.5">
        <input
          type="text"
          value={newTodoText}
          onChange={(e) => setNewTodoText(e.target.value)}
          placeholder="Додати задачу..."
          className="h-9 min-w-0 flex-1 rounded-lg border border-[#262d3d] bg-[#161b26] px-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500/60"
        />
        <button
          type="submit"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white transition-colors hover:bg-indigo-500"
          title="Додати задачу"
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}
