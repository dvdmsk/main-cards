import './cardTodosTheme.css';
import { ClearConfirmModal } from './ClearConfirmModal';
import { useEffect, useRef, useState } from 'react';
import { Bell, CheckSquare, Plus, Square, Trash2, UserRound, Zap } from 'lucide-react';
import type { TaskStats, TodoItem, WorkspaceMember } from '../../types/card';
import { parseTaskList, plainTaskText } from '../../lib/parseTaskList';
import { taskAttachmentKey } from '../../lib/taskAttachments';
import { PasteTextButton } from '../ui/PasteTextButton';
import { canCompleteInOrder, moveTodo } from '../../lib/todoOrder';
import { useTodoDrag } from '../../hooks/useTodoDrag';
import { TodoOrderHandle } from './TodoOrderHandle';
import { OptionPicker } from '../ui/OptionPicker';
import { TaskDetailModal } from '../tasks/TaskDetailModal';
import { ActionMenu } from '../ui/ActionMenu';
import { TaskProgressBar } from '../ui/TaskProgressBar';
import { TaskText } from '../ui/TaskText';
import { formatCreatedAt } from '../../lib/createdDates';
import { isTaskRowClick } from '../../lib/taskRowClick';

interface CardTodosSectionProps {
  accentColor?: string | null;
  cardId?: string;
  workspaceId?: string;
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
  onToast?: (message: string) => void;
}

export function CardTodosSection({
  accentColor,
  cardId,
  workspaceId,
  todos,
  stats,
  reminders,
  reminderError,
  members = [],
  nudgingTodoId,
  listMode = false,
  onAddMany,
  onClearTodos,
  onAssignAll,
  strictOrder = false,
  onReorder,
  onAddTodo,
  onToggleTodo,
  onDeleteTodo,
  onOpenReminder,
  onPlanTodo,
  onAssignTodo,
  onNudgeTodo,
  onToast,
}: CardTodosSectionProps) {
  const [newTodoText, setNewTodoText] = useState('');
  const todoListRef = useRef<HTMLDivElement>(null);
  const shouldScrollToNew = useRef(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [draftTodoId] = useState(() => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `draft-${Date.now()}`));
  const [confirmClear, setConfirmClear] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const detail = todos.find(todo => todo.id === detailId);
  const strict = strictOrder && !listMode;
  const [pasteHint, setPasteHint] = useState('');
  function importList(text: string, html = '') {
    const items = parseTaskList(text, html);
    if (!items.length || !onAddMany) return false;
    shouldScrollToNew.current = true;
    onAddMany(items);
    const msg = `Додано елементів: ${items.length}`;
    setPasteHint(msg);
    onToast?.(msg);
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
  function openNewTodo(text?: string) {
    if (text) setNewTodoText(previous => previous ? previous + '\n' + text : text);
    setShowAddForm(true);
  }

  const isShared = members.length > 1;
  function move(from: string, to: string) {
    const next = moveTodo(todos, from, to);
    if (next !== todos) onReorder?.(next);
  }

  const drag = useTodoDrag(move);

  useEffect(() => {
    if (shouldScrollToNew.current) {
      shouldScrollToNew.current = false;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          todoListRef.current?.lastElementChild?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
        });
      });
    }
  }, [todos.length]);

  return (
    <section className="task-panel rounded-2xl p-3 sm:p-4"
      onPaste={event => {
        const target = event.target;
        if (target instanceof Element &&
          target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
        const text = event.clipboardData.getData('text/plain');
        const html = event.clipboardData.getData('text/html');
        event.stopPropagation();
        if (importList(text, html)) { event.preventDefault(); return; }
        // A paste while a checklist button has focus should still reach the new-task field.
        if (text.trim()) {
          event.preventDefault();
          openNewTodo(text.trim());
        }
      }}>
      {detail && (
        <TaskDetailModal
          accentColor={accentColor}
          text={detail.text}
          description={detail.description ?? ''}
          descriptionImages={detail.descriptionImages ?? []}
          isCompleted={detail.isCompleted}
          createdAt={detail.createdAt}
          plannedDate={detail.plannedDate}
          assigneeId={detail.assigneeId ?? null}
          members={members}
          workspaceId={workspaceId}
          attachmentKey={cardId ? taskAttachmentKey(detail.id, cardId) : undefined}
          busy={nudgingTodoId === detail.id}
          onClose={() => setDetailId(null)}
          onPlan={onPlanTodo ? () => { setDetailId(null); onPlanTodo(detail.id); } : undefined}
          onReminder={!detail.isCompleted ? () => { setDetailId(null); onOpenReminder(detail.id); } : undefined}
          onPing={!detail.isCompleted && onNudgeTodo ? () => onNudgeTodo(detail) : undefined}
          onDelete={() => { onDeleteTodo(detail.id); onToast?.('Задачу видалено'); setDetailId(null); }}
          onSave={(patch) => {
            if (patch.isCompleted !== detail.isCompleted) onToggleTodo(detail.id);
            if (onAssignTodo && (patch.assigneeId ?? null) !== (detail.assigneeId ?? null)) {
              onAssignTodo(detail.id, patch.assigneeId ?? null);
            }
            const nextDesc = patch.description?.trim() ? patch.description : undefined;
            const nextImgs = patch.descriptionImages?.length ? patch.descriptionImages : undefined;
            const imgsChanged =
              (nextImgs?.length ?? 0) !== (detail.descriptionImages?.length ?? 0) ||
              (nextImgs ?? []).some((img, i) => img.id !== detail.descriptionImages?.[i]?.id);
            if (onReorder && (patch.text !== detail.text || (nextDesc ?? '') !== (detail.description ?? '') || imgsChanged)) {
              onReorder(todos.map(todo => {
                if (todo.id !== detail.id) return todo;
                const updated = { ...todo, text: patch.text };
                if (nextDesc !== undefined) updated.description = nextDesc;
                else delete updated.description;
                if (nextImgs !== undefined) updated.descriptionImages = nextImgs;
                else delete updated.descriptionImages;
                return updated;
              }));
            }
            setDetailId(null);
          }}
        />
      )}
      {showAddForm && (
        <TaskDetailModal
          isNew
          accentColor={accentColor}
          text={newTodoText}
          description=""
          isCompleted={false}
          members={members}
          workspaceId={workspaceId}
          attachmentKey={cardId ? taskAttachmentKey(draftTodoId, cardId) : undefined}
          onClose={() => { setNewTodoText(''); setShowAddForm(false); }}
          onSave={(patch) => {
            const text = patch.text.trim();
            if (!text) return;
            if (!importList(text)) {
              shouldScrollToNew.current = true;
              onAddTodo(plainTaskText(text));
              onToast?.('Задачу додано');
            }
            setNewTodoText('');
            setShowAddForm(false);
          }}
        />
      )}
      {confirmClear && <ClearConfirmModal title="Очистити задачі?"
        description="Усі задачі цієї нотатки буде очищено в чернетці. Зміна застосовується після збереження."
        onCancel={() => setConfirmClear(false)} onConfirm={() => { onClearTodos?.(); setConfirmClear(false); }} />}
      <div className="mb-3 flex min-h-9 items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {listMode ? `Список (${todos.length})` : `Чекліст (${stats.completed}/${stats.total})`}
        </h4>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`task-percent w-9 text-right text-xs font-semibold text-emerald-400 ${listMode || !stats.total ? 'invisible' : ''}`}>{stats.percent}%</span>
          {onClearTodos && todos.length > 0 && (
            <button type="button" onClick={() => setConfirmClear(true)}
              title="Очистити задачі" aria-label="Очистити задачі"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs text-rose-300 hover:bg-rose-500/10">
              <Trash2 className="h-4 w-4" />
              <span className="hidden sm:inline">Очистити</span>
            </button>
          )}
          <PasteTextButton onText={text => { if (!importList(text)) openNewTodo(text); }}
            onFallback={() => setPasteHint('Встав список у поле через Ctrl+V або команду «Вставити».')} />
          <button
            type="button"
            onClick={() => openNewTodo()}
            title={listMode ? 'Додати елемент' : 'Додати задачу'}
            aria-label={listMode ? 'Додати елемент' : 'Додати задачу'}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            <span>{listMode ? 'Елемент' : 'Задача'}</span>
          </button>
        </div>
      </div>

      <div className={listMode || !stats.total ? 'invisible' : ''} aria-hidden={listMode || !stats.total}>
        <TaskProgressBar percent={stats.percent} className="mb-3 h-1.5 w-full" />
      </div>

      {reminderError && (
        <p role="alert" className="text-xs text-rose-400">
          {reminderError}
        </p>
      )}

      {isShared && onAssignAll && todos.length > 0 && <div className="task-toolbar">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <OptionPicker label="Призначити всім елементам" value="__choose"
            onChange={value => onAssignAll(value === '__none' ? null : value)}
            options={[{ value: '__choose', label: 'Обрати виконавця' }, { value: '__none', label: 'Без виконавця' },
              ...members.map(member => ({ value: member.uid, label: member.displayName, avatar: member.photoURL, person: true }))]}
            className="min-w-0 flex-1 max-w-[200px]"
          />
        </div>
      </div>}

      <div ref={todoListRef} data-todo-list className="todo-list space-y-1.5">
        {todos.map((todo, index) => (
          <div
            key={todo.id}
            data-todo-id={todo.id}
            onClick={event => { if (isTaskRowClick(event)) setDetailId(todo.id); }}
            style={drag.rowStyle(todo.id)}
            className={`todo-row cursor-pointer rounded-lg border bg-white/[0.05] px-3 py-2 text-xs backdrop-blur-sm transition-colors ${drag.draggingId === todo.id ? 'border-teal-400 bg-teal-500/15' : 'border-[#39545a]/70 hover:border-teal-400/45 hover:bg-white/[0.08]'}`}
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
              <button type="button" aria-label="Видалити задачу" title="Видалити задачу" onClick={() => { onDeleteTodo(todo.id); onToast?.('Задачу видалено'); }}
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
