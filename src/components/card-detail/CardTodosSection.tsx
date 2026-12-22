import { ClearConfirmModal } from './ClearConfirmModal';
import { useEffect, useRef, useState } from 'react';
import { Bell, CheckSquare, Plus, Square, Trash2, X, Zap } from 'lucide-react';
import type { TaskStats, TodoItem, WorkspaceMember } from '../../types/card';
import { parseTaskList, plainTaskText } from '../../lib/parseTaskList';
import { PasteTextButton } from '../ui/PasteTextButton';
import { canCompleteInOrder, moveTodo } from '../../lib/todoOrder';
import { useTodoDrag } from '../../hooks/useTodoDrag';
import { TodoOrderHandle } from './TodoOrderHandle';
import { OptionPicker } from '../ui/OptionPicker';
import { ActionMenu } from '../ui/ActionMenu';
import { TaskProgressBar } from '../ui/TaskProgressBar';

interface CardTodosSectionProps {
  todos: TodoItem[];
  stats: TaskStats;
  reminders: Record<string, number>;
  reminderError: string;
  members?: WorkspaceMember[];
  nudgingTodoId?: string | null;
  listMode?: boolean;
  onListModeChange?: (listMode: boolean) => void;
  onAddMany?: (texts: string[]) => void;
  onClearTodos?: () => void;
  onAssignAll?: (assigneeId: string | null) => void;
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
  listMode = false,
  onListModeChange,
  onAddMany,
  onClearTodos,
  onAssignAll,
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
  const [showAddForm, setShowAddForm] = useState(() => todos.length === 0);
  const [confirmClear, setConfirmClear] = useState(false);
  const strict = strictOrder && !listMode;
  const [pasteHint, setPasteHint] = useState('');
  function importList(text: string, html = '') {
    const items = parseTaskList(text, html);
    if (!items.length || !onAddMany) return false;
    onAddMany(items);
    setPasteHint(`Додано елементів: ${items.length}`);
    return true;
  }
  const pasteListRef = useRef(importList);
  pasteListRef.current = importList;
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target;
      if (!(target === document.body || (target instanceof Element && target.closest('[role="tab"]')))) return;
      if (pasteListRef.current(event.clipboardData?.getData('text/plain') ?? '',
        event.clipboardData?.getData('text/html') ?? '')) event.preventDefault();
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);
  const isShared = members.length > 1;
  function move(from: string, to: string) {
    const next = moveTodo(todos, from, to);
    if (next !== todos) onReorder?.(next);
  }

  const drag = useTodoDrag(move);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newTodoText.trim();
    if (!text) return;
    if (!importList(text)) onAddTodo(plainTaskText(text));
    setNewTodoText('');
  };

  return (
    <section className="rounded-2xl border border-[#262d3d] bg-[#121620] p-4"
      onPaste={event => {
        const text = event.clipboardData.getData('text/plain');
        const html = event.clipboardData.getData('text/html');
        if (importList(text, html)) event.preventDefault();
      }}>
      {confirmClear && <ClearConfirmModal title="Очистити задачі?"
        description="Усі задачі цієї картки буде очищено в чернетці. Зміна застосовується після збереження."
        onCancel={() => setConfirmClear(false)} onConfirm={() => { onClearTodos?.(); setConfirmClear(false); }} />}
      <div className="mb-3 flex min-h-9 items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {listMode ? `Список (${todos.length})` : `Чекліст (${stats.completed}/${stats.total})`}
        </h4>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`w-9 text-right text-xs font-semibold text-emerald-400 ${listMode || !stats.total ? 'invisible' : ''}`}>{stats.percent}%</span>
          <PasteTextButton onText={text => { if (!importList(text)) setNewTodoText(text); }}
            onFallback={() => setPasteHint('Встав список у поле нижче через Ctrl+V або команду «Вставити».')} />
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
      {onListModeChange && (
        <div className="inline-flex h-10 shrink-0 items-center rounded-xl border border-[#343d50] bg-[#10141d] p-1">
          {([false, true] as const).map(mode => (
            <button key={String(mode)} type="button" aria-pressed={listMode === mode}
              onClick={() => onListModeChange(mode)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${listMode === mode ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}>
              {mode ? 'Список' : 'Чекліст'}
            </button>
          ))}
        </div>
      )}
      {onStrictOrderChange && (
        <button type="button" role="switch" aria-checked={strict} disabled={listMode} onClick={() => onStrictOrderChange(!strict)}
          className={`inline-flex h-10 shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 items-center gap-2.5 rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 ${strict
            ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200'
            : 'border-[#343d50] bg-[#161b26] text-slate-300 hover:border-indigo-500/50'}`}>
          <span aria-hidden="true" className={`relative block h-5 w-9 shrink-0 rounded-full transition-colors ${strict ? 'bg-indigo-500' : 'bg-slate-600'}`}>
            <span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${strict ? 'translate-x-4' : 'translate-x-0'}`} />
          </span>
          Строгий порядок
        </button>
      )}
      </div>

      <div className={listMode || !stats.total ? 'invisible' : ''} aria-hidden={listMode || !stats.total}>
        <TaskProgressBar percent={stats.percent} className="mb-3 h-1.5 w-full" />
      </div>

      {reminderError && (
        <p role="alert" className="text-xs text-rose-400">
          {reminderError}
        </p>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {isShared && onAssignAll && todos.length > 0 ? (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <OptionPicker label="Призначити всім елементам" value="__choose"
              onChange={value => onAssignAll(value === '__none' ? null : value)}
              options={[{ value: '__choose', label: 'Обрати виконавця' }, { value: '__none', label: 'Без виконавця' },
                ...members.map(member => ({ value: member.uid, label: member.displayName, avatar: member.photoURL, person: true }))]}
              className="min-w-0 flex-1 max-w-[200px]"
            />
          </div>
        ) : <span />}

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowAddForm(v => !v)}
            aria-expanded={showAddForm}
            title={listMode ? 'Додати елемент' : 'Додати задачу'}
            aria-label={listMode ? 'Додати елемент' : 'Додати задачу'}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
              showAddForm
                ? 'bg-indigo-600 text-white'
                : 'border border-indigo-500/40 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-600 hover:text-white'
            }`}
          >
            <Plus className="h-4 w-4" />
            <span>{listMode ? 'Елемент' : 'Задача'}</span>
          </button>
          {onClearTodos && todos.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              title="Очистити задачі"
              aria-label="Очистити задачі"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 transition-colors hover:bg-rose-500/20"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {showAddForm && (
        <form onSubmit={handleSubmit} className="animate-tab-in mb-3 flex gap-1.5">
          <input
            type="text"
            autoFocus={todos.length > 0}
            value={newTodoText}
            onChange={(e) => setNewTodoText(e.target.value)}
            placeholder={listMode ? 'Додати елемент...' : 'Додати задачу...'}
            className="h-9 min-w-0 flex-1 rounded-lg border border-[#262d3d] bg-[#161b26] px-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500/60"
          />
          <button
            type="submit"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white transition-colors hover:bg-indigo-500"
            title="Зберегти задачу"
            aria-label="Зберегти задачу"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>
      )}

      <div data-todo-list className="todo-list space-y-1.5">
        {todos.map((todo, index) => (
          <div
            key={todo.id}
            data-todo-id={todo.id}
            style={drag.rowStyle(todo.id)}
            className={`todo-row rounded-lg border bg-[#161b26] px-3 py-2 text-xs transition-colors ${drag.draggingId === todo.id ? 'border-indigo-400' : 'border-[#262d3d]/70 hover:border-[#364056]'}`}
          >
            <div className="todo-main">
            {onReorder && (
              <>
                <TodoOrderHandle onStart={drag.start} onMove={drag.move} onFinish={drag.finish} />
                <span className="text-slate-400">{index + 1}.</span>
              </>
            )}
            {listMode ? (
              <>
                <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center text-slate-500">•</span>
                <span className="min-w-0 flex-1 text-slate-200">{plainTaskText(todo.text)}</span>
              </>
            ) : (
            <>
            <button
              type="button"
              aria-label={todo.isCompleted ? 'Позначити невиконаною' : 'Позначити виконаною'}
              disabled={strict && !todo.isCompleted && !canCompleteInOrder(todos, todo.id)}
              title={strict && !todo.isCompleted && !canCompleteInOrder(todos, todo.id) ? 'Спочатку виконай попередню задачу' : undefined}
              onClick={() => onToggleTodo(todo.id)}
              className="flex h-5 w-5 shrink-0 items-center justify-center disabled:opacity-35 text-slate-400 transition-colors hover:text-emerald-400"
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
              {plainTaskText(todo.text)}
            </span>
            </>
            )}
            </div>
            <div className="todo-actions">
            {isShared && onAssignTodo && (
              <OptionPicker label="Виконавець задачі" value={todo.assigneeId ?? ''}
                onChange={value => onAssignTodo(todo.id, value || null)}
                options={[{ value: '', label: 'Без виконавця' }, ...members.map(member => ({
                  value: member.uid, label: member.displayName, avatar: member.photoURL, person: true,
                }))]} className="max-w-[180px]" />
            )}
            <div className="todo-desktop-actions">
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
            <div className="todo-mobile-menu">
              <ActionMenu label="Дії із задачею" actions={[
                ...(!todo.isCompleted && isShared && onNudgeTodo ? [{
                  label: 'Надіслати нагадування учаснику', icon: <Zap className="h-4 w-4" />,
                  disabled: nudgingTodoId === todo.id, onSelect: () => onNudgeTodo(todo),
                }] : []),
                ...(!todo.isCompleted ? [{
                  label: 'Запланувати нагадування', icon: <Bell className="h-4 w-4" />,
                  onSelect: () => onOpenReminder(todo.id),
                }] : []),
                { label: 'Видалити задачу', icon: <X className="h-4 w-4" />, danger: true,
                  onSelect: () => onDeleteTodo(todo.id) },
              ]}>
                <span className="sr-only">Дії із задачею</span>
              </ActionMenu>
            </div>
            </div>
          </div>
        ))}
      </div>

      {pasteHint && <p role="status" className="mt-2 text-xs text-emerald-400">{pasteHint}</p>}
    </section>
  );
}
