import { useState } from 'react';
import { ArrowDown, ArrowUp, Bell, CheckSquare, Plus, Square, X, Zap } from 'lucide-react';
import type { TaskStats, TodoItem, WorkspaceMember } from '../../types/card';
import { canCompleteInOrder, moveTodo } from '../../lib/todoOrder';
import { TodoOrderHandle } from './TodoOrderHandle';
import { OptionPicker } from '../ui/OptionPicker';
import { TaskProgressBar } from '../ui/TaskProgressBar';

interface CardTodosSectionProps {
  todos: TodoItem[];
  stats: TaskStats;
  reminders: Record<string, number>;
  reminderError: string;
  members?: WorkspaceMember[];
  nudgingTodoId?: string | null;
  strictOrder?: boolean;
  onStrictOrderChange?: (strict: boolean) => void;
  onReorder?: (todos: TodoItem[]) => void;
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
  strictOrder = false,
  onStrictOrderChange,
  onReorder,
  onAddTodo,
  onToggleTodo,
  onDeleteTodo,
  onOpenReminder,
  onAssignTodo,
  onNudgeTodo,
}: CardTodosSectionProps) {
  const [newTodoText, setNewTodoText] = useState('');
  const strict = strictOrder;
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const isShared = members.length > 1;
  function move(from: string, to: string) {
    const next = moveTodo(todos, from, to);
    if (next !== todos) onReorder?.(next);
  }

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

      {onStrictOrderChange && (
        <button type="button" role="switch" aria-checked={strict} onClick={() => onStrictOrderChange(!strict)}
          className={`mb-3 inline-flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 ${strict
            ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200'
            : 'border-[#343d50] bg-[#161b26] text-slate-300 hover:border-indigo-500/50'}`}>
          <span aria-hidden="true" className={`relative h-5 w-9 rounded-full transition-colors ${strict ? 'bg-indigo-500' : 'bg-slate-600'}`}>
            <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${strict ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
          </span>
          Строгий порядок
        </button>
      )}

      {stats.total > 0 && <TaskProgressBar percent={stats.percent} className="mb-3 h-1.5 w-full" />}

      {reminderError && (
        <p role="alert" className="text-xs text-rose-400">
          {reminderError}
        </p>
      )}

      <div className="space-y-1.5">
        {todos.map((todo, index) => (
          <div
            key={todo.id}
            data-todo-id={todo.id}
            className={`flex flex-wrap items-center gap-2 rounded-lg border bg-[#161b26] px-3 py-2 text-xs transition-colors ${dragging && dragTarget === todo.id ? 'border-indigo-400' : 'border-[#262d3d]/70 hover:border-[#364056]'}`}
          >
            {onReorder && (
              <>
                <TodoOrderHandle id={todo.id} onMove={move} onTarget={target => { setDragTarget(target); setDragging(target !== null); }} />
                <span className="text-slate-400">{index + 1}.</span>
                <div className="flex">
                  <button type="button" aria-label="Перемістити вгору" disabled={index === 0}
                    onClick={() => move(todo.id, todos[index - 1].id)}
                    className="p-1 text-slate-400 disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" aria-label="Перемістити вниз" disabled={index === todos.length - 1}
                    onClick={() => move(todo.id, todos[index + 1].id)}
                    className="p-1 text-slate-400 disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
                </div>
              </>
            )}
            <button
              type="button"
              aria-label={todo.isCompleted ? 'Позначити невиконаною' : 'Позначити виконаною'}
              disabled={strict && !todo.isCompleted && !canCompleteInOrder(todos, todo.id)}
              title={strict && !todo.isCompleted && !canCompleteInOrder(todos, todo.id) ? 'Спочатку виконай попередню задачу' : undefined}
              onClick={() => onToggleTodo(todo.id)}
              className="disabled:opacity-35 shrink-0 text-slate-400 transition-colors hover:text-emerald-400"
            >
              {todo.isCompleted ? (
                <CheckSquare className="h-4 w-4 text-emerald-400" />
              ) : (
                <Square className="h-4 w-4" />
              )}
            </button>
            <span
              onClick={() => {
                if (!strict || todo.isCompleted || canCompleteInOrder(todos, todo.id)) onToggleTodo(todo.id);
              }}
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
                  'inline-flex h-9 shrink-0 items-center justify-center rounded-lg ' + (strict ? 'px-2 ' : 'w-9 ') + (reminders[todo.id] ? 'bg-amber-500/10 text-amber-400' : 'text-slate-400 hover:bg-[#262d3d] hover:text-indigo-300')
                }
              >
                <Bell className="h-5 w-5" />
                {strict && <span className="ml-1 text-xs">Час</span>}
              </button>
            )}
            {reminders[todo.id] && !todo.isCompleted && (
              <button type="button" onClick={() => onOpenReminder(todo.id)}
                className="text-xs text-amber-300">
                {new Date(reminders[todo.id]).toLocaleString('uk-UA', { dateStyle: 'short', timeStyle: 'short' })}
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
