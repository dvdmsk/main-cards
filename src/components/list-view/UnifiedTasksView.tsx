import { TaskText } from '../ui/TaskText';
import { isTaskRowClick } from '../../lib/taskRowClick';
import { TaskDetailModal } from '../tasks/TaskDetailModal';
import { taskAttachmentKey, standaloneAttachmentKey } from '../../lib/taskAttachments';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import { useTodoDrag } from '../../hooks/useTodoDrag';
import { useBackLayer } from '../../hooks/useBackStack';
import { useSwipeTabs } from '../../hooks/useSwipeTabs';
import { TodoOrderHandle } from '../card-detail/TodoOrderHandle';
import type { CardItem, WorkspaceMember } from '../../types/card';
import type { StandaloneTask } from '../../hooks/useStandaloneTasks';
import { setTaskCompletion, taskHistory } from '../../lib/taskHistory';
import { canCompleteInOrder } from '../../lib/todoOrder';
import { createId } from '../../lib/tree';
import { formatCreatedAt, noteCreatedAt, sortByCreated, type CreatedSort } from '../../lib/createdDates';
import { CreatedSortPicker } from '../ui/CreatedSortPicker';
import { OptionPicker } from '../ui/OptionPicker';
import { Modal } from '../ui/Modal';
import { ExportMenu } from '../ui/ExportMenu';
import { PaginationBar } from '../ui/PaginationBar';
import { tasksExport } from '../../lib/listExport';
import { COMMAND_SCHEMA_DOCS } from '../../lib/workspaceCommands';
import { ReminderDialog } from '../reminders/ReminderDialog';
import { loadReminders, removeReminder } from '../../lib/reminders';
import { localDateKey, relativeDateKey, taskClipboardText } from '../../lib/taskPlanning';
import { TaskPlanDialog } from '../tasks/TaskPlanDialog';
import { TaskImportModal } from '../tasks/TaskImportModal';
import { noteColor } from '../../lib/graphConnection';
import type { TaskStats } from '../../types/card';

interface Props {
  cards: CardItem[];
  tasks: StandaloneTask[];
  members: WorkspaceMember[];
  userId: string | null;
  error: string;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onAdd: (text: string, date?: string | null) => Promise<void>;
  onAddMany: (texts: string[], date?: string | null) => Promise<void>;
  pasteText: string | null;
  onPasteTasks: (text: string) => void;
  onClosePaste: () => void;
  onScopeStats: (stats: TaskStats) => void;
  onSave: (task: StandaloneTask) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onUpdateCard: (id: string, patch: Partial<CardItem>) => Promise<void>;
  onOpenCard: (id: string) => void;
  onPing: (card: CardItem, todoId: string) => void;
  onPingStandalone: (task: StandaloneTask) => void;
  onError: (message: string) => void;
}

type TaskTab = 'all' | 'today' | 'scheduled' | 'undated' | 'completed';

const taskTabs: { value: TaskTab; label: string }[] = [
  { value: 'all', label: 'Усі' },
  { value: 'today', label: 'Сьогодні' },
  { value: 'scheduled', label: 'Заплановані' },
  { value: 'undated', label: 'Без дати' },
  { value: 'completed', label: 'Виконані' },
];

const PAGE_SIZE = 25;

export function UnifiedTasksView({ cards, tasks, members, userId, error, searchQuery = '', onSearchChange, onAdd, onSave, onDelete,
  onUpdateCard, onOpenCard, onPing, onPingStandalone, onError, onAddMany, pasteText, onPasteTasks, onClosePaste, onScopeStats }: Props) {
  const [localQuery, setLocalQuery] = useState(searchQuery);
  const activeQuery = onSearchChange ? searchQuery : localQuery;
  const setQuery = (value: string) => {
    if (onSearchChange) onSearchChange(value);
    else setLocalQuery(value);
  };
  const [tab, setTab] = useState<TaskTab>('all');
  useBackLayer(tab !== 'all', () => setTab('all'));
  const [tabDir, setTabDir] = useState<'left' | 'right'>('right');
  const [page, setPage] = useState(1);
  const panelRef = useRef<HTMLDivElement>(null);
  const changeTab = (next: TaskTab) => {
    const prevIdx = taskTabs.findIndex(item => item.value === tab);
    const nextIdx = taskTabs.findIndex(item => item.value === next);
    setTabDir(nextIdx >= prevIdx ? 'right' : 'left');
    setTab(next);
    setPage(1);
    if (panelRef.current) {
      if (typeof panelRef.current.scrollTo === 'function') panelRef.current.scrollTo({ top: 0 });
      else panelRef.current.scrollTop = 0;
    }
  };
  const swipeTabs = useSwipeTabs<TaskTab>({
    items: taskTabs.map(t => t.value),
    active: tab,
    onChange: changeTab,
  });
  const [scheduledDate] = useState(() => relativeDateKey(1));
  const [planning, setPlanning] = useState<{ id: string; cardId?: string; draft?: boolean } | null>(null);
  const [text, setText] = useState('');
  const [creating, setCreating] = useState(false);
  const [draftTaskId, setDraftTaskId] = useState(() => createId());
  const [sort, setSort] = useState<CreatedSort>('newest');
  const [assigning, setAssigning] = useState<{ id: string; cardId?: string } | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; cardId?: string } | null>(null);
  const [reminder, setReminder] = useState<{ id: string; cardId: string; text: string; task: boolean; assigneeId?: string | null; dueAt?: number; legacyOrigin?: { cardId: string; todoId: string } } | null>(null);
  const [editing, setEditing] = useState<StandaloneTask | null>(null);
  const [cardDetail, setCardDetail] = useState<{ id: string; cardId: string } | null>(null);
  const detailCard = cards.find(card => card.id === cardDetail?.cardId);
  const detailTodo = detailCard?.todos.find(todo => todo.id === cardDetail?.id);
  const [busy, setBusy] = useState(false);
  const [dragTask, setDragTask] = useState<{ id: string; cardId?: string; isCompleted: boolean } | null>(null);
  const [dropTab, setDropTab] = useState<TaskTab | null>(null);
  const [optimisticOrder, setOptimisticOrder] = useState<string[] | null>(null);
  const optimisticTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (optimisticTimerRef.current) clearTimeout(optimisticTimerRef.current);
  }, []);

  const rowKeyOf = (item: { id: string; card?: CardItem | null; cardId?: string }) =>
    `${item.card?.id ?? item.cardId ?? 'standalone'}:${item.id}`;

  const handleDropOnTab = (targetTab: TaskTab) => {
    const item = dragTask;
    setDragTask(null);
    setDropTab(null);
    if (!item) return;
    if (targetTab === 'scheduled') {
      setPlanning({ id: item.id, cardId: item.cardId });
      return;
    }
    void run(async () => {
      if (item.cardId) {
        const card = cards.find(c => c.id === item.cardId);
        if (!card) return;
        await onUpdateCard(card.id, {
          todos: card.todos.map(t => {
            if (t.id !== item.id) return t;
            if (targetTab === 'today') return { ...t, plannedDate: todayKey };
            if (targetTab === 'undated') return { ...t, plannedDate: null };
            if (targetTab === 'completed') return setTaskCompletion(t, true, userId);
            if (targetTab === 'all' && t.isCompleted) return setTaskCompletion(t, false, userId);
            return t;
          }),
        });
      } else {
        const task = tasks.find(t => t.id === item.id);
        if (!task) return;
        if (targetTab === 'today') await onSave({ ...task, plannedDate: todayKey });
        else if (targetTab === 'undated') await onSave({ ...task, plannedDate: null });
        else if (targetTab === 'completed') await onSave(setTaskCompletion(task, true, userId));
        else if (targetTab === 'all' && task.isCompleted) await onSave(setTaskCompletion(task, false, userId));
      }
    });
  };
  const history = tab === 'completed';
  useEffect(() => {
    const url = new URL(window.location.href);
    const id = url.searchParams.get('task');
    const task = tasks.find(item => item.id === id);
    if (!task || url.searchParams.get('workspace') !== task.workspaceId) return;
    setEditing(task);
    url.searchParams.delete('task');
    url.searchParams.delete('workspace');
    window.history.replaceState(null, '', url);
  }, [tasks]);
  const allRows = useMemo(() => [
    ...tasks.map(task => ({ ...task, card: null as CardItem | null, linkedNoteId: task.noteId ?? null })),
    ...cards.flatMap(card => card.todos.map(todo => ({ ...todo, workspaceId: card.workspaceId, card, linkedNoteId: card.id }))),
  ], [tasks, cards]);
  const todayKey = localDateKey();
  const scopedRows = allRows.filter(row => {
    if (tab === 'completed') return row.isCompleted || taskHistory(row).some(event => event.status === 'completed');
    if (tab === 'all') return true;
    if (tab === 'today') return row.plannedDate === todayKey;
    if (tab === 'scheduled') return Boolean(row.plannedDate && row.plannedDate !== todayKey);
    return !row.plannedDate;
  });
  const completed = scopedRows.filter(row => row.isCompleted).length;
  const total = scopedRows.length;
  useEffect(() => {
    onScopeStats({ total, completed, remaining: total - completed, percent: total ? Math.round(100 * completed / total) : 0 });
  }, [total, completed, onScopeStats]);
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (event.defaultPrevented || pasteText !== null || editing || cardDetail || planning || assigning || reminder || deleting) return;
      const target = event.target;
      if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      const raw = event.clipboardData?.getData('text/plain') ?? '';
      const html = event.clipboardData?.getData('text/html') ?? '';
      const content = taskClipboardText(raw, html);
      if (!content.trim()) return;
      event.preventDefault();
      onPasteTasks(content);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [pasteText, editing, cardDetail, planning, assigning, reminder, deleting, onPasteTasks]);
  const normalizedQuery = activeQuery.trim().toLowerCase();
  const cardTitleById = useMemo(() => new Map(cards.map(c => [c.id, c.title.toLowerCase()])), [cards]);
  const matchingRows = scopedRows
    .filter(row => {
      const matchesStatus = history ? taskHistory(row).some(event => event.status === 'completed') : !row.isCompleted;
      if (!matchesStatus) return false;
      if (!normalizedQuery) return true;
      const noteTitle = row.linkedNoteId ? cardTitleById.get(row.linkedNoteId) ?? '' : '';
      const desc = 'description' in row && typeof row.description === 'string' ? row.description.toLowerCase() : '';
      return row.text.toLowerCase().includes(normalizedQuery) || desc.includes(normalizedQuery) || noteTitle.includes(normalizedQuery);
    });
  const baseRows = history
    ? matchingRows.sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
    : (() => {
        const pinned = matchingRows.filter(row => row.pinned);
        const normal = matchingRows.filter(row => !row.pinned);
        const sortGroup = (group: typeof matchingRows) => {
          if (sort !== 'list') return sortByCreated(group, sort, row => row.createdAt);
          return [...group].sort((a, b) => {
            const ao = a.sortOrder;
            const bo = b.sortOrder;
            if (typeof ao === 'number' && typeof bo === 'number') return ao - bo;
            if (typeof ao === 'number') return -1;
            if (typeof bo === 'number') return 1;
            return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
          });
        };
        return [...sortGroup(pinned), ...sortGroup(normal)];
      })();

  const rows = useMemo(() => {
    if (!optimisticOrder || history) return baseRows;
    const rank = new Map(optimisticOrder.map((key, idx) => [key, idx]));
    return [...baseRows].sort((a, b) => {
      const ra = rank.get(rowKeyOf(a));
      const rb = rank.get(rowKeyOf(b));
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return 0;
    });
  }, [baseRows, optimisticOrder, history]);

  const togglePin = (row: (typeof allRows)[number]) => {
    const nextPinned = !row.pinned;
    void run(async () => {
      if (row.card) {
        await onUpdateCard(row.card.id, {
          todos: row.card.todos.map(t => t.id === row.id ? { ...t, pinned: nextPinned } : t),
        });
      } else {
        const task = tasks.find(t => t.id === row.id);
        if (!task) return;
        await onSave({ ...task, pinned: nextPinned });
      }
    });
  };

  const reorderByKeys = (fromKey: string, toKey: string) => {
    if (history || fromKey === toKey) return;
    const fromIdx = rows.findIndex(r => rowKeyOf(r) === fromKey);
    const toIdx = rows.findIndex(r => rowKeyOf(r) === toKey);
    if (fromIdx === -1 || toIdx === -1) return;

    const moved = rows[fromIdx];
    const targetRow = rows[toIdx];
    const withoutMoved = rows.filter((_, i) => i !== fromIdx);
    const insertIdx = Math.min(toIdx, withoutMoved.length);
    const nextList = [...withoutMoved.slice(0, insertIdx), moved, ...withoutMoved.slice(insertIdx)];
    const targetPinned = Boolean(targetRow.pinned);
    const pinChanged = Boolean(moved.pinned) !== targetPinned;

    // Show new order immediately so there is zero flash back to old position
    setOptimisticOrder(nextList.map(rowKeyOf));
    if (optimisticTimerRef.current) clearTimeout(optimisticTimerRef.current);
    optimisticTimerRef.current = setTimeout(() => setOptimisticOrder(null), 1500);

    const prev = withoutMoved[insertIdx - 1];
    const next = withoutMoved[insertIdx];

    if (sort !== 'list') setSort('list');

    const hasPrev = prev && typeof prev.sortOrder === 'number';
    const hasNext = next && typeof next.sortOrder === 'number';
    const newOrder =
      hasPrev && hasNext && next.sortOrder! > prev.sortOrder!
        ? (prev.sortOrder! + next.sortOrder!) / 2
        : hasPrev
          ? prev.sortOrder! + 1000
          : hasNext
            ? next.sortOrder! - 1000
            : (insertIdx + 1) * 1000;

    const needsFullReindex =
      sort !== 'list' ||
      (!hasPrev && !hasNext) ||
      Boolean(hasPrev && hasNext && Math.abs(next.sortOrder! - prev.sortOrder!) < 1e-6);

    const patchItem = async (row: (typeof allRows)[number], sortOrder: number, pinned?: boolean) => {
      if (row.card) {
        await onUpdateCard(row.card.id, {
          todos: row.card.todos.map(t => t.id === row.id ? { ...t, sortOrder, ...(pinned !== undefined ? { pinned } : {}) } : t),
        });
      } else {
        const task = tasks.find(t => t.id === row.id);
        if (!task) return;
        await onSave({ ...task, sortOrder, ...(pinned !== undefined ? { pinned } : {}) });
      }
    };

    void run(async () => {
      try {
        if (needsFullReindex) {
          const pageSliceStart = Math.max(0, (safePage - 1) * PAGE_SIZE);
          const slice = nextList.slice(pageSliceStart, pageSliceStart + PAGE_SIZE);
          const byCard = new Map<string, Map<string, number>>();
          const standaloneUpdates: { task: StandaloneTask; sortOrder: number; pinned?: boolean }[] = [];
          slice.forEach((item, idx) => {
            const orderVal = (pageSliceStart + idx + 1) * 1000;
            const isMoved = rowKeyOf(item) === fromKey;
            if (item.card) {
              let map = byCard.get(item.card.id);
              if (!map) { map = new Map(); byCard.set(item.card.id, map); }
              map.set(item.id, orderVal);
            } else {
              const task = tasks.find(t => t.id === item.id);
              if (task) standaloneUpdates.push({ task, sortOrder: orderVal, ...(isMoved && pinChanged ? { pinned: targetPinned } : {}) });
            }
          });
          const ops: Promise<void>[] = [];
          for (const [cardId, updates] of byCard.entries()) {
            const card = cards.find(c => c.id === cardId);
            if (card) {
              ops.push(onUpdateCard(cardId, {
                todos: card.todos.map(t => {
                  if (!updates.has(t.id)) return t;
                  const isMoved = rowKeyOf({ id: t.id, card }) === fromKey;
                  return { ...t, sortOrder: updates.get(t.id), ...(isMoved && pinChanged ? { pinned: targetPinned } : {}) };
                }),
              }));
            }
          }
          for (const { task, sortOrder, pinned } of standaloneUpdates) {
            ops.push(onSave({ ...task, sortOrder, ...(pinned !== undefined ? { pinned } : {}) }));
          }
          await Promise.all(ops);
        } else {
          await patchItem(moved, newOrder, pinChanged ? targetPinned : undefined);
        }
      } finally {
        if (optimisticTimerRef.current) clearTimeout(optimisticTimerRef.current);
        optimisticTimerRef.current = setTimeout(() => setOptimisticOrder(null), 250);
      }
    });
  };

  const taskDrag = useTodoDrag(reorderByKeys);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRows = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const changePage = (next: number) => {
    setPage(Math.max(1, Math.min(next, totalPages)));
    if (panelRef.current) {
      if (typeof panelRef.current.scrollTo === 'function') panelRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      else panelRef.current.scrollTop = 0;
    }
  };
  const quickDate = tab === 'today' ? todayKey : tab === 'scheduled' ? scheduledDate : null;

  async function addToScope(value: string) {
    await onAdd(value, quickDate);
  }

  async function importTasks(items: string[], cardId: string | null, date: string | null) {
    if (!cardId) { await onAddMany(items, date); return; }
    const card = cards.find(item => item.id === cardId);
    if (!card) throw new Error('Нотатку не знайдено.');
    const createdAt = new Date().toISOString();
    await onUpdateCard(card.id, { todos: [...card.todos, ...items.map(text => ({
      id: createId(), text, isCompleted: false, createdAt, ...(date ? { plannedDate: date } : {}),
    }))] });
  }

  async function savePlan(date: string | null) {
    if (!planning) return;
    if (planning.draft) {
      setEditing(previous => previous ? { ...previous, plannedDate: date } : previous);
      return;
    }
    if (planning.cardId) {
      const card = cards.find(item => item.id === planning.cardId);
      if (!card) throw new Error('Нотатку не знайдено.');
      await onUpdateCard(card.id, { todos: card.todos.map(todo => todo.id === planning.id ? { ...todo, plannedDate: date } : todo) });
    } else {
      const task = tasks.find(item => item.id === planning.id);
      if (!task) throw new Error('Задачу не знайдено.');
      await onSave({ ...task, plannedDate: date });
    }
  }

  async function openReminder(row: typeof rows[number]) {
    const cardId = row.card?.id ?? row.id;
    const legacyOrigin = row.card ? undefined : tasks.find(task => task.id === row.id)?.reminderOrigin;
    let dueAt: number | undefined;
    if (userId && import.meta.env.VITE_PUSH_API_URL) {
      try {
        dueAt = (await loadReminders(cardId))[row.card ? row.id : 'standalone'];
        if (!dueAt && legacyOrigin) dueAt = (await loadReminders(legacyOrigin.cardId))[legacyOrigin.todoId];
      }
      catch { onError('Не вдалося перевірити наявне нагадування.'); }
    }
    setReminder({ id: row.id, cardId, text: row.text, task: !row.card, assigneeId: row.assigneeId, dueAt, legacyOrigin });
  }

  async function deleteTask() {
    if (!deleting) return;
    const { id, cardId } = deleting;
    if (cardId) {
      const card = cards.find(item => item.id === cardId);
      if (!card) throw new Error('Нотатку не знайдено');
      await onUpdateCard(cardId, { todos: card.todos.filter(todo => todo.id !== id) });
    } else {
      const origin = tasks.find(task => task.id === id)?.reminderOrigin;
      await onDelete(id);
      if (origin && userId && import.meta.env.VITE_PUSH_API_URL) {
        try { await removeReminder(userId, origin.cardId, origin.todoId); }
        catch { onError('Не вдалося скасувати попереднє нагадування.'); }
      }
    }
    if (userId && import.meta.env.VITE_PUSH_API_URL) {
      try { await removeReminder(userId, cardId ?? id, cardId ? id : 'standalone'); }
      catch { onError('Задачу видалено, але нагадування не вдалося скасувати.'); }
    }
    setDeleting(null);
  }
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await action(); } catch { onError('Не вдалося зберегти задачу.'); }
    finally { setBusy(false); }
  }
  return (
    <div className="relative flex h-full min-h-0 flex-col px-3 pb-3 pt-3 md:px-8">
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
        {/* Fixed header, search & folder tabs */}
        <div className="shrink-0">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h1 className="text-base font-semibold text-white">Задачі <span className="text-xs font-medium text-teal-300">({rows.length})</span></h1>
            <div className="flex items-center gap-1.5">
              <CreatedSortPicker value={sort} onChange={setSort} />
              <ExportMenu
                disabled={!rows.length}
                getTable={() => tasksExport(rows, cards, members)}
                getAiMarkdown={() => {
                  const date = new Date().toISOString().slice(0, 10);
                  const tabLabel = taskTabs.find((t) => t.value === tab)?.label ?? tab;
                  const filterLabel = normalizedQuery ? `${tabLabel}, пошук: «${activeQuery.trim()}»` : tabLabel;
                  const payload = rows.map((r) => ({
                    id: r.id,
                    kind: r.card ? 'note_todo' : 'standalone',
                    ...(r.card ? { cardId: r.card.id, noteTitle: r.card.title } : {}),
                    text: r.text,
                    ...(typeof r.description === 'string' && r.description ? { description: r.description } : {}),
                    isCompleted: r.isCompleted,
                    plannedDate: r.plannedDate ?? null,
                    ...(r.assigneeId ? { assigneeId: r.assigneeId } : {}),
                    ...(r.pinned ? { pinned: true } : {}),
                    ...(typeof r.sortOrder === 'number' ? { sortOrder: r.sortOrder } : {}),
                    createdAt: r.createdAt ?? null,
                    completedAt: r.completedAt ?? null,
                  }));
                  return {
                    filename: `mindcards-tasks-${tab}-ai-${date}.md`,
                    content: `${COMMAND_SCHEMA_DOCS}\n\n---\n\n## Вибірка задач (${filterLabel}, ${payload.length} шт.)\n\`\`\`json\n${JSON.stringify(payload, null, 2)}\n\`\`\`\n\n## Моє завдання:\n(опиши тут, що потрібно проаналізувати, знайти дублі, оновити або видалити — поверни JSON-пакет команд \`mindcards-commands\`)\n`,
                  };
                }}
              />
            </div>
          </div>

          <div className="relative mb-2.5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={activeQuery}
              onChange={event => { setQuery(event.target.value); setPage(1); }}
              placeholder="Пошук задач за назвою або описом..."
              aria-label="Пошук задач"
              className="h-9 w-full rounded-xl border border-[#39545a] bg-[#263940]/70 pl-9 pr-8 text-xs text-slate-100 placeholder-slate-400 outline-none transition focus:border-teal-400/60"
            />
            {activeQuery && (
              <button
                type="button"
                aria-label="Очистити пошук"
                onClick={() => { setQuery(''); setPage(1); }}
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div role="tablist" aria-label="Фільтр задач" className="folder-tabs">
            {taskTabs.map(({ value, label }, index) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={tab === value}
                tabIndex={tab === value ? 0 : -1}
                onClick={() => changeTab(value)}
                onDragOver={event => {
                  if (!dragTask) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                  if (dropTab !== value) setDropTab(value);
                }}
                onDragLeave={() => {
                  if (dropTab === value) setDropTab(null);
                }}
                onDrop={event => {
                  event.preventDefault();
                  handleDropOnTab(value);
                }}
                onKeyDown={event => {
                  const next = event.key === 'ArrowRight' ? (index + 1) % taskTabs.length
                    : event.key === 'ArrowLeft' ? (index + taskTabs.length - 1) % taskTabs.length
                    : event.key === 'Home' ? 0 : event.key === 'End' ? taskTabs.length - 1 : -1;
                  if (next < 0) return;
                  event.preventDefault();
                  changeTab(taskTabs[next].value);
                  (event.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
                }}
                className={`folder-tab ${dropTab === value ? 'folder-tab-drop' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable folder tab panel */}
        <div className="folder-tab-panel flex min-h-0 flex-1 flex-col overflow-hidden !p-0" {...swipeTabs}>
        <div ref={panelRef} className="scroll-fade-y min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-2.5 pb-10 sm:p-4 sm:pb-10">
        <div key={`${tab}-${safePage}`} className={`space-y-3 ${tabDir === 'right' ? 'animate-slide-from-right' : 'animate-slide-from-left'}`}>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        {!rows.length && <p className="text-sm text-slate-400">{history ? 'Виконаних задач поки немає.' : 'У цьому списку поки немає активних задач.'}</p>}
        <div data-todo-list className="space-y-2">
            {visibleRows.map(row => {
            const parentNote = row.linkedNoteId ? cards.find(card => card.id === row.linkedNoteId) : undefined;
            const themedColor = parentNote?.graphColor ? noteColor(parentNote.graphColor) : undefined;
            const currentRowKey = rowKeyOf(row);
            const isDraggingThis = taskDrag.draggingId === currentRowKey;
            const canReorder = !history && !busy;
            return <div key={currentRowKey}
            data-todo-id={currentRowKey}
            draggable={!busy && !taskDrag.draggingId}
            onDragStart={event => {
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', row.id);
              setDragTask({ id: row.id, cardId: row.card?.id, isCompleted: row.isCompleted });
            }}
            onDragEnd={() => {
              setDragTask(null);
              setDropTab(null);
            }}
            tabIndex={0} role="group" aria-label={'Задача: ' + row.text}
            style={{
              ...(themedColor ? ({ '--note-color': themedColor } as React.CSSProperties) : undefined),
              ...(taskDrag.rowStyle(currentRowKey) ?? {}),
            }}
            onKeyDown={event => {
              if (event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return;
              event.preventDefault();
              if (row.card) setCardDetail({ id: row.id, cardId: row.card.id });
              else setEditing(tasks.find(task => task.id === row.id) ?? null);
            }}
            onClick={event => {
              if (!isTaskRowClick(event)) return;
              if (row.card) setCardDetail({ id: row.id, cardId: row.card.id });
              else setEditing(tasks.find(task => task.id === row.id) ?? null);
            }}
            className={`task-list-row relative grid min-w-0 cursor-pointer grid-cols-[auto_1fr] items-center gap-x-2 gap-y-2 rounded-xl border p-2.5 transition-colors sm:flex sm:flex-row sm:items-center sm:p-3 ${isDraggingThis ? 'border-teal-400' : ''} ${themedColor
              ? 'task-row-themed'
              : 'border-[#39545a] bg-[#263940]'}`}>
            <div className="order-2 col-start-1 flex shrink-0 items-center gap-2 border-t border-white/10 pt-1.5 sm:order-1 sm:border-t-0 sm:pt-0">
            {canReorder && (
              <TodoOrderHandle onStart={taskDrag.start} onMove={taskDrag.move} onFinish={taskDrag.finish} />
            )}
            {!history && <button type="button" disabled={busy || Boolean(row.card?.strictTaskOrder && !row.isCompleted && !canCompleteInOrder(row.card.todos, row.id))} aria-label="Виконати"
              onClick={() => void run(async () => {
                if (row.card) await onUpdateCard(row.card.id, { todos: row.card.todos.map(t => t.id === row.id ? setTaskCompletion(t, true, userId) : t) });
                else await onSave(setTaskCompletion(tasks.find(t => t.id === row.id)!, true, userId));
                if (userId && import.meta.env.VITE_PUSH_API_URL) {
                  try {
                    await removeReminder(userId, row.card?.id ?? row.id, row.card ? row.id : 'standalone');
                    const origin = row.card ? undefined : tasks.find(task => task.id === row.id)?.reminderOrigin;
                    if (origin) await removeReminder(userId, origin.cardId, origin.todoId);
                  }
                  catch { onError('Задачу виконано, але нагадування не вдалося скасувати.'); }
                }
              })}
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${themedColor ? 'task-row-check' : 'border-slate-500'}`} />}
            </div>
            <div className="order-1 col-span-2 min-w-0 flex-1 sm:order-2">
              <div className={`min-w-0 break-words text-left text-sm text-slate-100 [overflow-wrap:anywhere] ${row.isCompleted ? 'line-through opacity-60' : ''}`}>
                <TaskText text={row.text} />
              </div>
              <p className="mt-1 text-xs text-slate-400">Створено · {formatCreatedAt(row.createdAt)}</p>
              {parentNote && <div className="mt-1">
                <button type="button" onClick={() => onOpenCard(parentNote.id)} className={`block w-full text-left text-xs ${themedColor ? 'task-row-accent' : 'text-indigo-300'}`}>{parentNote.title}</button>
                <p className="text-xs text-slate-400">Нотатка · {formatCreatedAt(noteCreatedAt(parentNote))}</p>
              </div>}
              {row.plannedDate && <p className={`text-xs ${themedColor ? 'task-row-accent' : 'text-teal-300'}`}>Заплановано · {row.plannedDate}</p>}
              {history && <details className="mt-1 text-xs text-slate-400">
                <summary className="cursor-pointer">{row.isCompleted ? 'Виконано' : 'Знову активна'} · {row.completedAt ? new Date(row.completedAt).toLocaleString('uk-UA') : 'Дата невідома'}</summary>
                <ul className="mt-1 space-y-1 pl-2">
                  {taskHistory(row).slice().reverse().map((event, index) => <li key={index}>
                    {event.status === 'completed' ? 'Виконано' : 'Відновлено'} · {event.at ? new Date(event.at).toLocaleString('uk-UA') : 'Дата невідома'}
                    {event.by && ' · ' + (members.find(m => m.uid === event.by)?.displayName ?? 'Учасник')}
                  </li>)}
                </ul>
              </details>}
              {row.assigneeId && <p className="text-xs text-slate-400">{members.find(m => m.uid === row.assigneeId)?.displayName ?? 'Учасник'}</p>}
            </div>
            <div className="order-3 col-start-2 flex shrink-0 items-center justify-end gap-1 border-t border-white/10 pt-1.5 sm:order-3 sm:border-t-0 sm:pt-0">
            {history && row.isCompleted && <button type="button" disabled={busy} onClick={() => void run(async () => {
              if (row.card) await onUpdateCard(row.card.id, { todos: row.card.todos.map(t => t.id === row.id ? setTaskCompletion(t, false, userId) : t) });
              else await onSave(setTaskCompletion(tasks.find(t => t.id === row.id)!, false, userId));
            })} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${themedColor ? 'task-row-pill' : 'bg-indigo-500/15 text-indigo-200'}`}>Відновити</button>}
              {!history && (
                <button
                  type="button"
                  disabled={busy}
                  aria-label={row.pinned ? 'Відкріпити задачу' : 'Закріпити вгорі'}
                  title={row.pinned ? 'Відкріпити задачу' : 'Закріпити вгорі'}
                  onClick={() => togglePin(row)}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${row.pinned ? 'bg-teal-500/20 text-teal-300 hover:bg-teal-500/30' : 'text-slate-400 hover:bg-white/10 hover:text-white'}`}
                >
                  <Pin className={`h-3.5 w-3.5 ${row.pinned ? 'fill-current' : ''}`} />
                </button>
              )}
              <button
                type="button"
                aria-label="Редагувати задачу"
                title="Редагувати задачу"
                onClick={() => {
                  if (row.card) setCardDetail({ id: row.id, cardId: row.card.id });
                  else setEditing(tasks.find(task => task.id === row.id) ?? null);
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Видалити задачу"
                title="Видалити задачу"
                onClick={() => setDeleting({ id: row.id, cardId: row.card?.id })}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>;
            })}
        </div>
        </div>
        </div>
        </div>

        {/* Fixed bottom bar: pagination + add button */}
        <div className="shrink-0 pt-2.5">
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <PaginationBar page={safePage} totalPages={totalPages} onChange={changePage} />
            <button
              type="button"
              aria-label="Додати задачу"
              title="Додати задачу"
              onClick={() => { setText(''); setDraftTaskId(createId()); setCreating(true); }}
              className="fab-solid ml-auto inline-flex h-10 w-10 shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold text-white transition active:scale-[0.97] sm:h-11 sm:w-auto sm:px-5"
            >
              <Plus className="h-5 w-5" />
              <span className="hidden sm:inline">Задача</span>
            </button>
          </div>
        </div>
      </div>
      {creating && (
        <TaskDetailModal
          isNew
          text={text}
          description=""
          isCompleted={false}
          plannedDate={quickDate}
          canChangeNote
          cards={cards}
          members={members}
          workspaceId={cards[0]?.workspaceId ?? tasks[0]?.workspaceId}
          attachmentKey={taskAttachmentKey(draftTaskId)}
          busy={busy}
          onClose={() => { if (!busy) setCreating(false); }}
          onSave={(patch) =>
            run(async () => {
              const targetCard = patch.noteId ? cards.find(c => c.id === patch.noteId) : undefined;
              const createdAt = new Date().toISOString();
              if (targetCard) {
                const newTodo = {
                  id: draftTaskId,
                  text: patch.text,
                  isCompleted: patch.isCompleted,
                  createdAt,
                  ...(quickDate ? { plannedDate: quickDate } : {}),
                  ...(patch.assigneeId ? { assigneeId: patch.assigneeId } : {}),
                  ...(patch.description?.trim() ? { description: patch.description } : {}),
                  ...(patch.descriptionImages?.length ? { descriptionImages: patch.descriptionImages } : {}),
                };
                await onUpdateCard(targetCard.id, { todos: [...targetCard.todos, newTodo] });
              } else {
                const wsId = cards[0]?.workspaceId ?? tasks[0]?.workspaceId;
                const hasExtra = Boolean(patch.description?.trim() || patch.descriptionImages?.length || patch.assigneeId || patch.isCompleted);
                if (wsId && hasExtra) {
                  await onSave({
                    id: draftTaskId,
                    workspaceId: wsId,
                    text: patch.text,
                    isCompleted: patch.isCompleted,
                    createdAt,
                    ...(quickDate ? { plannedDate: quickDate } : {}),
                    ...(patch.assigneeId ? { assigneeId: patch.assigneeId } : {}),
                    ...(patch.description?.trim() ? { description: patch.description } : {}),
                    ...(patch.descriptionImages?.length ? { descriptionImages: patch.descriptionImages } : {}),
                  });
                } else {
                  await addToScope(patch.text);
                }
              }
              setText('');
              setCreating(false);
            })
          }
        />
      )}
      {pasteText !== null && <TaskImportModal initialText={pasteText} cards={cards}
        initialDate={quickDate ?? undefined}
        onImport={importTasks} onClose={onClosePaste} />}
      {planning && <TaskPlanDialog
        value={planning.draft ? editing?.plannedDate : planning.cardId ? cards.find(card => card.id === planning.cardId)?.todos.find(todo => todo.id === planning.id)?.plannedDate
          : tasks.find(task => task.id === planning.id)?.plannedDate}
        onSave={savePlan} onClose={() => setPlanning(null)} />}
      {assigning && <Modal onClose={() => setAssigning(null)} ariaLabel="Призначити виконавця" zIndexClass="z-[110]">
        <h2 className="mb-3 text-lg font-semibold text-white">Виконавець задачі</h2>
        <OptionPicker label="Виконавець" className="w-full"
          value={(assigning.cardId ? cards.find(c => c.id === assigning.cardId)?.todos.find(t => t.id === assigning.id) : tasks.find(t => t.id === assigning.id))?.assigneeId ?? ''}
          options={[{ value: '', label: 'Без виконавця' }, ...members.map(m => ({ value: m.uid, label: m.displayName, avatar: m.photoURL, person: true }))]}
          onChange={value => void run(async () => {
            if (assigning.cardId) {
              const card = cards.find(c => c.id === assigning.cardId);
              if (!card) throw new Error('Нотатку не знайдено');
              await onUpdateCard(card.id, { todos: card.todos.map(t => t.id === assigning.id ? { ...t, assigneeId: value || null } : t) });
            } else {
              const task = tasks.find(t => t.id === assigning.id);
              if (!task) throw new Error('Задачу не знайдено');
              await onSave({ ...task, assigneeId: value || null });
            }
            setAssigning(null);
          })} />
        <button type="button" onClick={() => setAssigning(null)} className="mt-4 rounded-lg px-3 py-2 text-sm text-slate-300">Закрити</button>
      </Modal>}
      {reminder && <ReminderDialog userId={userId} cardId={reminder.cardId} workspaceId={reminder.task ? tasks.find(t => t.id === reminder.id)?.workspaceId ?? '' : cards.find(c => c.id === reminder.cardId)?.workspaceId ?? ''}
        todoId={reminder.task ? 'standalone' : reminder.id} text={reminder.text} dueAt={reminder.dueAt}
        itemKind={reminder.task ? 'task' : 'card'} legacyOrigin={reminder.legacyOrigin} targetUid={reminder.assigneeId}
        targetName={members.find(m => m.uid === reminder.assigneeId)?.displayName} onClose={() => setReminder(null)} />}
      {deleting && <Modal onClose={() => setDeleting(null)} ariaLabel="Видалити задачу" zIndexClass="z-[110]">
        <h2 className="text-lg font-semibold text-white">Видалити задачу?</h2>
        <p className="mt-2 text-sm text-slate-400">Цю дію неможливо скасувати.</p>
        <div className="mt-4 flex justify-end gap-3">
          <button type="button" onClick={() => setDeleting(null)} className="text-sm text-slate-300">Скасувати</button>
          <button type="button" disabled={busy} onClick={() => void run(deleteTask)} className="rounded-lg bg-rose-600 px-3 py-2 text-sm text-white">Видалити</button>
        </div>
      </Modal>}
      {cardDetail && detailCard && detailTodo && (
        <TaskDetailModal
          accentColor={detailCard.graphColor}
          text={detailTodo.text}
          description={detailTodo.description ?? ''}
          descriptionImages={detailTodo.descriptionImages ?? []}
          isCompleted={detailTodo.isCompleted}
          createdAt={detailTodo.createdAt}
          plannedDate={detailTodo.plannedDate}
          assigneeId={detailTodo.assigneeId ?? null}
          noteId={detailCard.id}
          noteTitle={detailCard.title}
          members={members}
          workspaceId={detailCard.workspaceId}
          attachmentKey={taskAttachmentKey(detailTodo.id, detailCard.id)}
          busy={busy}
          onClose={() => setCardDetail(null)}
          onOpenNote={(id) => {
            setCardDetail(null);
            onOpenCard(id);
          }}
          onPlan={() => {
            setPlanning(cardDetail);
            setCardDetail(null);
          }}
          onReminder={() => {
            const row = rows.find((item) => item.id === detailTodo.id && item.card?.id === detailCard.id);
            setCardDetail(null);
            if (row) void openReminder(row);
          }}
          onPing={() => {
            if (!detailTodo.assigneeId) {
              setAssigning(cardDetail);
              setCardDetail(null);
              return;
            }
            setCardDetail(null);
            onPing(detailCard, detailTodo.id);
          }}
          onDelete={() => {
            setDeleting({ id: detailTodo.id, cardId: detailCard.id });
            setCardDetail(null);
          }}
          onSave={(patch) =>
            run(async () => {
              await onUpdateCard(detailCard.id, {
                todos: detailCard.todos.map((t) => {
                  if (t.id !== detailTodo.id) return t;
                  const updated = {
                    ...setTaskCompletion(t, patch.isCompleted, userId),
                    text: patch.text,
                    assigneeId: patch.assigneeId ?? null,
                  };
                  if (patch.description?.trim()) updated.description = patch.description;
                  else delete updated.description;
                  if (patch.descriptionImages?.length) updated.descriptionImages = patch.descriptionImages;
                  else delete updated.descriptionImages;
                  return updated;
                }),
              });
              setCardDetail(null);
            })
          }
        />
      )}
      {editing && (
        <TaskDetailModal
          text={editing.text}
          description={editing.description ?? ''}
          descriptionImages={editing.descriptionImages ?? []}
          isCompleted={editing.isCompleted}
          createdAt={editing.createdAt}
          plannedDate={editing.plannedDate}
          assigneeId={editing.assigneeId ?? null}
          noteId={editing.noteId ?? null}
          canChangeNote
          cards={cards}
          members={members}
          workspaceId={editing.workspaceId}
          attachmentKey={standaloneAttachmentKey(editing)}
          busy={busy}
          onClose={() => setEditing(null)}
          onPlan={() => setPlanning({ id: editing.id, draft: true })}
          onReminder={() => {
            const row = rows.find((item) => item.id === editing.id && !item.card);
            setEditing(null);
            if (row) void openReminder(row);
          }}
          onPing={() => {
            if (!editing.assigneeId) {
              setAssigning({ id: editing.id });
              setEditing(null);
              return;
            }
            setEditing(null);
            onPingStandalone(editing);
          }}
          onDelete={() => {
            setDeleting({ id: editing.id });
            setEditing(null);
          }}
          onSave={(patch) =>
            run(async () => {
              const updated: StandaloneTask = {
                ...setTaskCompletion(editing, patch.isCompleted, userId),
                text: patch.text,
                noteId: patch.noteId ?? null,
                assigneeId: patch.assigneeId ?? null,
              };
              if (patch.description?.trim()) updated.description = patch.description;
              else delete updated.description;
              if (patch.descriptionImages?.length) updated.descriptionImages = patch.descriptionImages;
              else delete updated.descriptionImages;
              await onSave(updated);
              setEditing(null);
            })
          }
        />
      )}
    </div>
  );
}
