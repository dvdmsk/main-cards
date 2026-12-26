import './cardTodosTheme.css';
import { ClearConfirmModal } from './ClearConfirmModal';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Bell, CheckSquare, Plus, Square, Trash2, UserRound, X, Zap } from 'lucide-react';
import type { TaskStats, TodoItem, WorkspaceMember } from '../../types/card';
import { parseTaskList, plainTaskText } from '../../lib/parseTaskList';
import { PasteTextButton } from '../ui/PasteTextButton';
import { canCompleteInOrder, moveTodo } from '../../lib/todoOrder';
import { useTodoDrag } from '../../hooks/useTodoDrag';
import { TodoOrderHandle } from './TodoOrderHandle';
import { OptionPicker } from '../ui/OptionPicker';
import { Modal } from '../ui/Modal';
import { ActionMenu } from '../ui/ActionMenu';
import { TaskProgressBar } from '../ui/TaskProgressBar';
import { TaskText } from '../ui/TaskText';
import { formatCreatedAt } from '../../lib/createdDates';
import { isTaskRowClick } from '../../lib/taskRowClick';

interface CardTodosSectionProps {
  accentColor?: string | null;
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
  onPlanTodo?: (todoId: string) => void;
  onAssignTodo?: (todoId: string, assigneeId: string | null) => void;
  onNudgeTodo?: (todo: TodoItem) => void;
}

export function CardTodosSection({
  accentColor,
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
  onPlanTodo,
  onAssignTodo,
  onNudgeTodo,
}: CardTodosSectionProps) {
  const [newTodoText, setNewTodoText] = useState('');
  const newTodoInput = useRef<HTMLInputElement>(null);
  const focusNewTodo = useRef(false);
  const pasteVersion = useRef(0);
  const pasteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const caretAfterPaste = useRef<number | null>(null);
  const [showAddForm, setShowAddForm] = useState(() => todos.length === 0);
  const [confirmClear, setConfirmClear] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const detail = todos.find(todo => todo.id === detailId);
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
  useEffect(() => {
    if (showAddForm && focusNewTodo.current) {
      focusNewTodo.current = false;
      newTodoInput.current?.focus();
    }
  }, [showAddForm]);
  function openNewTodo(text?: string) {
    if (text) setNewTodoText(previous => previous ? previous + ' ' + text : text);
    if (showAddForm) newTodoInput.current?.focus();
    else { focusNewTodo.current = true; setShowAddForm(true); }
  }
  useEffect(() => () => {
    if (pasteTimer.current) clearTimeout(pasteTimer.current);
    pasteVersion.current++;
  }, []);
  useLayoutEffect(() => {
    if (caretAfterPaste.current !== null && newTodoInput.current) {
      newTodoInput.current.setSelectionRange(caretAfterPaste.current, caretAfterPaste.current);
      caretAfterPaste.current = null;
    }
  }, [newTodoText]);

  function insertPastedTaskText(raw: string, html = '') {
    if (!raw && !html) return;
    const list = parseTaskList(raw, html);
    if (list.length > 1 && importList(raw, html)) return;
    const input = newTodoInput.current;
    if (!input) return;
    const text = (raw || list[0] || '').replace(/\r?\n/g, ' ').trim();
    if (!text) return;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    const next = input.value.slice(0, start) + text + input.value.slice(end);
    caretAfterPaste.current = start + text.length;
    setNewTodoText(next);
  }

  const isShared = members.length > 1;
  function move(from: string, to: string) {
    const next = moveTodo(todos, from, to);
    if (next !== todos) onReorder?.(next);
  }

  const drag = useTodoDrag(move);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newTodoText.trim();
    if (!text) { newTodoInput.current?.focus(); return; }
    if (!importList(text)) onAddTodo(plainTaskText(text));
    setNewTodoText('');
    newTodoInput.current?.focus();
  };

  return (
    <section className="task-panel rounded-2xl p-3 sm:p-4"
      onPaste={event => {
        const target = event.target;
        if (target !== newTodoInput.current && target instanceof Element &&
          target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
        const text = event.clipboardData.getData('text/plain');
        const html = event.clipboardData.getData('text/html');
        event.stopPropagation();
        if (importList(text, html)) { event.preventDefault(); return; }
        // A paste while a checklist button has focus should still reach the new-task field.
        if (target !== newTodoInput.current && text.trim()) {
          event.preventDefault();
          openNewTodo(text.trim());
        }
      }}>
      {detail && <Modal accentColor={accentColor} onClose={() => setDetailId(null)} ariaLabel="Деталі задачі" zIndexClass="z-[110]"
        panelClassName="max-h-[85dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-[#4b636d] bg-[#263940] p-4 shadow-2xl sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-slate-400">Деталі задачі</h3>
          <button type="button" onClick={() => setDetailId(null)} aria-label="Закрити" title="Закрити"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-[#39545a] hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="my-4 whitespace-pre-wrap break-words text-base leading-relaxed text-slate-100"><TaskText text={detail.text} /></p>
        <p className="mb-3 text-xs text-slate-400">Створено · {formatCreatedAt(detail.createdAt)}</p>
        {members.length > 0 && onAssignTodo && <div className="mb-4">
          <p className="mb-1.5 text-xs text-slate-400">Виконавець</p>
          <OptionPicker label="Виконавець задачі" value={detail.assigneeId ?? ''}
            onChange={value => onAssignTodo(detail.id, value || null)}
            options={[{ value: '', label: 'Без виконавця' }, ...members.map(m => ({
              value: m.uid, label: m.displayName, avatar: m.photoURL, person: true,
            }))]} />
        </div>}
        <div className="flex items-center justify-end gap-2 border-t border-[#365158] pt-3">
          {!detail.isCompleted && onNudgeTodo && <button type="button" onClick={() => onNudgeTodo(detail)}
            disabled={nudgingTodoId === detail.id} aria-label="Надіслати push" title="Надіслати push"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-amber-300 hover:bg-amber-500/15">
            <Zap className="h-6 w-6" />
          </button>}
          {!detail.isCompleted && <button type="button" onClick={() => { setDetailId(null); onOpenReminder(detail.id); }}
            aria-label={reminders[detail.id] ? 'Змінити нагадування' : 'Запланувати нагадування'}
            title={reminders[detail.id] ? 'Змінити нагадування' : 'Запланувати нагадування'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-indigo-300 hover:bg-indigo-500/15">
            <Bell className="h-6 w-6" />
          </button>}
          <button type="button" onClick={() => { onDeleteTodo(detail.id); setDetailId(null); }}
            aria-label="Видалити" title="Видалити задачу"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300">
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      </Modal>}
      {confirmClear && <ClearConfirmModal title="Очистити задачі?"
        description="Усі задачі цієї нотатки буде очищено в чернетці. Зміна застосовується після збереження."
        onCancel={() => setConfirmClear(false)} onConfirm={() => { onClearTodos?.(); setConfirmClear(false); }} />}
      <div className="mb-3 flex min-h-9 items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {listMode ? `Список (${todos.length})` : `Чекліст (${stats.completed}/${stats.total})`}
        </h4>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`task-percent w-9 text-right text-xs font-semibold text-emerald-400 ${listMode || !stats.total ? 'invisible' : ''}`}>{stats.percent}%</span>
          <PasteTextButton onText={text => { if (!importList(text)) openNewTodo(text); }}
            onFallback={() => setPasteHint('Встав список у поле нижче через Ctrl+V або команду «Вставити».')} />
        </div>
      </div>

      <details className="mb-3 text-xs text-slate-400">
        <summary className="cursor-pointer">Налаштування списку</summary>
        <div className="mt-2 flex flex-wrap items-center gap-2">
      <div className="mb-3 flex flex-wrap items-center gap-2">
      {onListModeChange && (
        <div className="inline-flex h-10 shrink-0 items-center rounded-xl border border-[#4b636d] bg-[#1b2b33] p-1">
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
            : 'border-[#4b636d] bg-[#263940] text-slate-300 hover:border-indigo-500/50'}`}>
          <span aria-hidden="true" className={`relative block h-5 w-9 shrink-0 rounded-full transition-colors ${strict ? 'bg-indigo-500' : 'bg-slate-600'}`}>
            <span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${strict ? 'translate-x-4' : 'translate-x-0'}`} />
          </span>
          Строгий порядок
        </button>
      )}
      </div>

        </div>
        {onClearTodos && todos.length > 0 && <button type="button" onClick={() => setConfirmClear(true)}
          className="mt-2 inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-rose-300 hover:bg-rose-500/10">
          <Trash2 className="h-4 w-4" /> Очистити задачі
        </button>}
      </details>
      <div className={listMode || !stats.total ? 'invisible' : ''} aria-hidden={listMode || !stats.total}>
        <TaskProgressBar percent={stats.percent} className="mb-3 h-1.5 w-full" />
      </div>

      {reminderError && (
        <p role="alert" className="text-xs text-rose-400">
          {reminderError}
        </p>
      )}

      {((isShared && onAssignAll && todos.length > 0) || !showAddForm) && <div className="task-toolbar">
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
          {!showAddForm && <button
            type="button"
            onClick={() => openNewTodo()}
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
          </button>}

        </div>
      </div>}

      {showAddForm && (
        <form onSubmit={handleSubmit} className="mb-3 flex min-w-0 items-center gap-2">
          <input
            type="text"
            ref={newTodoInput}
            value={newTodoText}
            onChange={(e) => { pasteVersion.current++; setNewTodoText(e.target.value); }}
            onPaste={event => {
              const raw = event.clipboardData.getData('text/plain');
              const html = event.clipboardData.getData('text/html');
              if (!raw && !html) return;
              pasteVersion.current++;
              event.preventDefault();
              event.stopPropagation();
              insertPastedTaskText(raw, html);
            }}
            onKeyDown={event => {
              if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== 'v') return;
              // Native paste is preferred. Some embedded browsers omit the paste event.
              const version = ++pasteVersion.current;
              if (pasteTimer.current) clearTimeout(pasteTimer.current);
              pasteTimer.current = setTimeout(() => {
                if (pasteVersion.current !== version || document.activeElement !== newTodoInput.current) return;
                if (!navigator.clipboard?.readText) return;
                void navigator.clipboard.readText().then(text => {
                  if (pasteVersion.current === version && document.activeElement === newTodoInput.current) {
                    pasteVersion.current++;
                    insertPastedTaskText(text);
                  }
                }).catch(() => {
                  if (pasteVersion.current === version) setPasteHint('Браузер не надав доступ до буфера. Спробуй кнопку «Вставити».');
                });
              }, 120);
            }}
            placeholder={listMode ? 'Додати елемент...' : 'Додати задачу...'}
            className="h-9 min-w-0 flex-1 rounded-lg border border-[#39545a] bg-[#263940] px-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500/60"
          />
          <button
            type="submit"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white transition-colors hover:bg-indigo-500"
            title="Додати задачу"
            aria-label="Додати задачу"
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
            onClick={event => { if (isTaskRowClick(event)) setDetailId(todo.id); }}
            style={drag.rowStyle(todo.id)}
            className={`todo-row cursor-pointer rounded-lg border bg-[#263940] px-3 py-2 text-xs transition-colors ${drag.draggingId === todo.id ? 'border-indigo-400' : 'border-[#39545a]/70 hover:border-[#364056]'}`}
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
                <div className="min-w-0 flex-1 text-left text-slate-200 [overflow-wrap:anywhere]">
                  <TaskText text={todo.text} /><p className="text-xs text-slate-400">{formatCreatedAt(todo.createdAt)}</p>
                </div>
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
                <CheckSquare className="task-check-complete h-4 w-4 text-emerald-400" />
              ) : (
                <Square className="h-4 w-4" />
              )}
            </button>
            <div className={`min-w-0 flex-1 text-left leading-relaxed [overflow-wrap:anywhere] ${todo.isCompleted ? 'text-slate-500 line-through' : 'text-slate-200'}`}>
              <TaskText text={todo.text} />
              <p className="text-xs text-slate-400 no-underline">{formatCreatedAt(todo.createdAt)}</p>
            </div>
            </>
            )}
            </div>
            <div className="todo-actions">
              <ActionMenu label="Дії з задачею" actions={[
                ...(onAssignTodo && members.length > 0 ? [{ label: todo.assigneeId ? 'Виконавець: ' + (members.find(m => m.uid === todo.assigneeId)?.displayName ?? 'Учасник') : 'Призначити виконавця', icon: <UserRound className="h-5 w-5" />, onSelect: () => setDetailId(todo.id) }] : []),
                ...(!todo.isCompleted && onNudgeTodo ? [{ label: 'Надіслати push', icon: <Zap className="h-5 w-5" />, disabled: nudgingTodoId === todo.id, onSelect: () => onNudgeTodo(todo) }] : []),
                ...(!todo.isCompleted ? [{ label: reminders[todo.id] ? 'Змінити нагадування' : 'Запланувати нагадування', icon: <Bell className="h-5 w-5" />, onSelect: () => onOpenReminder(todo.id) }] : []),
                ...(onPlanTodo ? [{ label: 'Запланувати на день', icon: <Bell className="h-5 w-5" />, onSelect: () => onPlanTodo(todo.id) }] : []),
                { label: 'Деталі задачі', icon: <Square className="h-5 w-5" />, onSelect: () => setDetailId(todo.id) },
              ]}>{null}</ActionMenu>
              <button type="button" aria-label="Видалити задачу" title="Видалити задачу" onClick={() => onDeleteTodo(todo.id)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300">
                <Trash2 className="h-5 w-5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {pasteHint && <p role="status" className="mt-2 text-xs text-emerald-400">{pasteHint}</p>}
    </section>
  );
}
