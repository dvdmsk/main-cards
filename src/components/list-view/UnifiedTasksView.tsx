import { TaskText, taskTextParts } from '../ui/TaskText';
import { isTaskRowClick } from '../../lib/taskRowClick';
import { TaskAttachments } from '../tasks/TaskAttachments';
import { taskAttachmentKey, standaloneAttachmentKey } from '../../lib/taskAttachments';
import { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, ArrowLeft, Bell, CalendarDays, FileText, History, Plus, Trash2, UserRound, X, Zap } from 'lucide-react';
import type { CardItem, WorkspaceMember } from '../../types/card';
import type { StandaloneTask } from '../../hooks/useStandaloneTasks';
import { setTaskCompletion, taskHistory } from '../../lib/taskHistory';
import { canCompleteInOrder } from '../../lib/todoOrder';
import { createId } from '../../lib/tree';
import { formatCreatedAt, noteCreatedAt, sortByCreated, type CreatedSort } from '../../lib/createdDates';
import { OptionPicker } from '../ui/OptionPicker';
import { Modal } from '../ui/Modal';
import { ActionMenu } from '../ui/ActionMenu';
import { ExportMenu } from '../ui/ExportMenu';
import { tasksExport } from '../../lib/listExport';
import { ReminderDialog } from '../reminders/ReminderDialog';
import { loadReminders, removeReminder } from '../../lib/reminders';
import { localDateKey, relativeDateKey, matchesDay, taskClipboardText, taskImportItems, type DayFilter } from '../../lib/taskPlanning';
import { TaskPlanDialog } from '../tasks/TaskPlanDialog';
import { TaskImportModal } from '../tasks/TaskImportModal';
import type { TaskStats } from '../../types/card';

interface Props {
  cards: CardItem[];
  tasks: StandaloneTask[];
  members: WorkspaceMember[];
  userId: string | null;
  error: string;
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

const dayTabs: { value: DayFilter; label: string }[] = [
  { value: 'today', label: 'Сьогодні' },
  { value: 'tomorrow', label: 'Завтра' },
  { value: 'scheduled', label: 'Інші дні' },
  { value: 'undated', label: 'Без дати' },
];

export function UnifiedTasksView({ cards, tasks, members, userId, error, onAdd, onSave, onDelete,
  onUpdateCard, onOpenCard, onPing, onPingStandalone, onError, onAddMany, pasteText, onPasteTasks, onClosePaste, onScopeStats }: Props) {
  const [mode, setMode] = useState<'date' | 'notes'>('date');
  const [selectedNote, setSelectedNote] = useState<{ id: string | null } | null>(null);
  const [day, setDay] = useState<DayFilter>('today');
  const [scheduledDate, setScheduledDate] = useState(() => relativeDateKey(2));
  const [planning, setPlanning] = useState<{ id: string; cardId?: string; draft?: boolean } | null>(null);
  const [text, setText] = useState('');
  const [history, setHistory] = useState(false);
  const [sort, setSort] = useState<CreatedSort>('newest');
  const [assigning, setAssigning] = useState<{ id: string; cardId?: string } | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; cardId?: string } | null>(null);
  const [reminder, setReminder] = useState<{ id: string; cardId: string; text: string; task: boolean; assigneeId?: string | null; dueAt?: number; legacyOrigin?: { cardId: string; todoId: string } } | null>(null);
  const [editing, setEditing] = useState<StandaloneTask | null>(null);
  const [cardDetail, setCardDetail] = useState<{ id: string; cardId: string } | null>(null);
  const detailCard = cards.find(card => card.id === cardDetail?.cardId);
  const detailTodo = detailCard?.todos.find(todo => todo.id === cardDetail?.id);
  const [busy, setBusy] = useState(false);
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
  const scopedRows = allRows.filter(row => history || (mode === 'notes'
    ? !selectedNote || row.linkedNoteId === selectedNote.id
    : matchesDay(row.plannedDate, day)));
  const noteGroups = useMemo(() => {
    const groups = new Map<string | null, { id: string | null; title: string; count: number }>();
    const titles = new Map(cards.map(card => [card.id, card.title]));
    for (const card of cards) groups.set(card.id, { id: card.id, title: card.title, count: 0 });
    for (const row of allRows) {
      if (row.isCompleted) continue;
      const id = row.linkedNoteId;
      const group = groups.get(id) ?? { id, title: id ? titles.get(id) ?? 'Нотатка' : 'Без нотатки', count: 0 };
      group.count++;
      groups.set(id, group);
    }
    return [...groups.values()];
  }, [allRows, cards]);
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
  const matchingRows = scopedRows
    .filter(row => history ? taskHistory(row).some(event => event.status === 'completed') : !row.isCompleted)
  const rows = history
    ? matchingRows.sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
    : sortByCreated(matchingRows, sort, row => row.createdAt);
  const showingNoteList = !history && mode === 'notes' && !selectedNote;
  const quickDate = mode === 'notes' ? null : day === 'today' ? localDateKey()
    : day === 'tomorrow' ? relativeDateKey(1) : day === 'scheduled' ? scheduledDate : null;

  async function addToScope(value: string) {
    if (mode === 'notes' && selectedNote?.id) {
      const card = cards.find(item => item.id === selectedNote.id);
      if (!card) throw new Error('Нотатку не знайдено.');
      await onUpdateCard(card.id, { todos: [...card.todos, {
        id: createId(), text: value.trim(), isCompleted: false, createdAt: new Date().toISOString(),
      }] });
    } else await onAdd(value, quickDate);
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
    <div className="h-full overflow-y-auto px-3 py-4 md:px-8">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-semibold text-white">{history ? 'Історія виконання' : 'Задачі'}</h1>
          <div className="flex items-center gap-1">
          <ExportMenu disabled={showingNoteList ? !noteGroups.length : !rows.length} getTable={() =>
            showingNoteList
              ? { title: 'Нотатки', columns: ['Назва', 'Активні задачі'], rows: noteGroups.map(group => [group.title, String(group.count)]) }
              : tasksExport(rows, cards, members)} />
          <ActionMenu label="Вигляд і фільтри задач" actions={[
            ...([['date', 'За датою'], ['notes', 'За нотатками']] as const).map(([value, label]) => ({
              label,
              checked: mode === value && !history,
              icon: value === 'date' ? <CalendarDays className="h-4 w-4" /> : <FileText className="h-4 w-4" />,
              onSelect: () => {
                setMode(!history && mode === value ? (value === 'date' ? 'notes' : 'date') : value);
                setSelectedNote(null);
                setHistory(false);
              },
            })),
            ...([['newest', 'Спочатку нові'], ['oldest', 'Спочатку старі'], ['list', 'Порядок у списку']] as const).map(([value, label]) => ({
              label: (sort === value ? '✓ ' : '') + label, icon: <ArrowDownUp className="h-4 w-4" />, onSelect: () => setSort(value),
            })),
            { label: history ? 'До активних задач' : 'Історія виконання', icon: <History className="h-4 w-4" />, onSelect: () => {
              setHistory(value => !value);
              setSelectedNote(null);
            } },
          ]}>{null}</ActionMenu>
          </div>
        </div>
        {history ? <p className="text-sm text-slate-300">Виконані задачі з усіх нотаток і днів</p>
          : mode === 'notes' ? <div className="flex items-center gap-2">
            {selectedNote && <button type="button" aria-label="До списку нотаток" onClick={() => setSelectedNote(null)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-[#39545a]"><ArrowLeft className="h-5 w-5" /></button>}
            <h2 className="min-w-0 text-base font-medium text-slate-100">{selectedNote
              ? noteGroups.find(group => group.id === selectedNote.id)?.title ?? cards.find(card => card.id === selectedNote.id)?.title ?? 'Без нотатки'
              : 'Нотатки'}</h2>
          </div>
          : <div role="tablist" aria-label="План за днями"
            className="grid grid-cols-4 gap-1 rounded-xl border border-[#39545a] bg-[#1b2b33] p-1">
            {dayTabs.map(({ value, label }, index) => <button key={value} type="button" role="tab"
              aria-selected={day === value} tabIndex={day === value ? 0 : -1}
              onClick={() => setDay(value)}
              onKeyDown={event => {
                const next = event.key === 'ArrowRight' ? (index + 1) % dayTabs.length
                  : event.key === 'ArrowLeft' ? (index + dayTabs.length - 1) % dayTabs.length
                  : event.key === 'Home' ? 0 : event.key === 'End' ? dayTabs.length - 1 : -1;
                if (next < 0) return;
                event.preventDefault();
                setDay(dayTabs[next].value);
                (event.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
              }}
              className={`min-h-9 rounded-lg px-1 text-xs font-medium sm:px-3 sm:text-sm ${day === value
                ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-300 hover:bg-[#30474d]'}`}>{label}</button>)}
          </div>}
        {showingNoteList && <div className="space-y-2">
          {noteGroups.map(group => <button key={group.id ?? 'unlinked'} type="button"
            onClick={() => setSelectedNote({ id: group.id })}
            className="flex w-full items-center gap-3 rounded-xl border border-[#39545a] bg-[#263940] p-3 text-left hover:border-teal-500">
            <FileText className="h-5 w-5 shrink-0 text-teal-300" />
            <span className="min-w-0 flex-1 break-words text-sm text-slate-100">{group.title}</span>
            <span className="text-xs text-slate-400">{group.count}</span>
          </button>)}
          {!noteGroups.length && <p className="text-sm text-slate-400">Нотаток поки немає.</p>}
        </div>}
        {!history && !showingNoteList && <form className="flex gap-2" onSubmit={event => {
          event.preventDefault();
          if (text.trim()) void run(async () => { await addToScope(text); setText(''); });
        }}>
          <input value={text} onChange={event => setText(event.target.value)} placeholder="Нова задача"
            onPaste={event => {
              const raw = event.clipboardData.getData('text/plain');
              const html = event.clipboardData.getData('text/html');
              if (taskImportItems(raw, html).length > 1) { event.preventDefault(); onPasteTasks(taskClipboardText(raw, html)); }
            }}
            aria-label="Нова задача" className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#4b636d] bg-[#263940] px-3 text-base text-white outline-indigo-400" />
          <button disabled={busy || !text.trim()} className="rounded-xl bg-indigo-600 px-3 text-white disabled:opacity-50" aria-label="Додати задачу"><Plus className="h-5 w-5" /></button>
        </form>}
        {!history && mode === 'date' && day === 'scheduled' && <label className="block text-xs text-slate-400">
          Дата для нової задачі
          <input type="date" value={scheduledDate} onChange={event => setScheduledDate(event.target.value || relativeDateKey(2))}
            className="ml-2 rounded-lg bg-[#263940] p-2 text-slate-100" />
        </label>}
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        {!showingNoteList && !rows.length && <p className="text-sm text-slate-400">{history ? 'Історія цього списку поки порожня.' : 'У цьому списку поки немає активних задач.'}</p>}
        <div className="space-y-2">
            {!showingNoteList && rows.map(row => <div key={(row.card?.id ?? 'standalone') + ':' + row.id}
            tabIndex={0} role="group" aria-label={'Задача: ' + row.text}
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
            className="flex min-w-0 cursor-pointer items-center gap-2 rounded-xl border border-[#39545a] bg-[#263940] p-3">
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
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-500" />}
            <div className="min-w-0 flex-1">
              <div className={`min-w-0 break-words text-left text-sm text-slate-100 [overflow-wrap:anywhere] ${row.isCompleted ? 'line-through opacity-60' : ''}`}>
                <TaskText text={row.text} />
              </div>
              <p className="mt-1 text-xs text-slate-400">Створено · {formatCreatedAt(row.createdAt)}</p>
              {row.linkedNoteId && (() => {
                const note = cards.find(card => card.id === row.linkedNoteId);
                return note ? <div className="mt-1">
                  <button type="button" onClick={() => onOpenCard(note.id)} className="block text-xs text-indigo-300">{note.title}</button>
                  <p className="text-xs text-slate-400">Нотатка · {formatCreatedAt(noteCreatedAt(note))}</p>
                </div> : null;
              })()}
              {row.plannedDate && <p className="text-xs text-teal-300">Заплановано · {row.plannedDate}</p>}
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
            {history && row.isCompleted && <button type="button" disabled={busy} onClick={() => void run(async () => {
              if (row.card) await onUpdateCard(row.card.id, { todos: row.card.todos.map(t => t.id === row.id ? setTaskCompletion(t, false, userId) : t) });
              else await onSave(setTaskCompletion(tasks.find(t => t.id === row.id)!, false, userId));
            })} className="rounded-lg bg-indigo-500/15 px-3 py-2 text-xs font-medium text-indigo-200">Відновити</button>}
            <ActionMenu label="Дії з задачею" actions={[
              { label: 'Запланувати на день', icon: <History className="h-5 w-5" />, onSelect: () => setPlanning({ id: row.id, cardId: row.card?.id }) },
              { label: 'Деталі задачі', icon: <FileText className="h-5 w-5" />, onSelect: () => {
                if (row.card) setCardDetail({ id: row.id, cardId: row.card.id });
                else setEditing(tasks.find(task => task.id === row.id) ?? null);
              } },
              { label: row.assigneeId ? 'Виконавець: ' + (members.find(m => m.uid === row.assigneeId)?.displayName ?? 'Учасник') : 'Призначити виконавця', icon: <UserRound className="h-5 w-5" />, onSelect: () => setAssigning({ id: row.id, cardId: row.card?.id }) },
              ...(!row.isCompleted ? [
                { label: 'Надіслати push', icon: <Zap className="h-5 w-5" />, onSelect: () => {
                  if (!row.assigneeId) { setAssigning({ id: row.id, cardId: row.card?.id }); return; }
                  if (row.card) onPing(row.card, row.id);
                  else onPingStandalone(tasks.find(t => t.id === row.id)!);
                } },
                { label: 'Запланувати нагадування', icon: <Bell className="h-5 w-5" />, onSelect: () => void openReminder(row) },
              ] : []),
            ]}>{null}</ActionMenu>
            <button type="button" aria-label="Видалити задачу" title="Видалити задачу"
              onClick={() => setDeleting({ id: row.id, cardId: row.card?.id })}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"><Trash2 className="h-5 w-5" /></button>
          </div>)}
        </div>
      </div>
      {pasteText !== null && <TaskImportModal initialText={pasteText} cards={cards}
        initialCardId={mode === 'notes' ? selectedNote?.id ?? undefined : undefined} initialDate={quickDate ?? undefined}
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
      {cardDetail && detailCard && detailTodo && <Modal accentColor={detailCard.graphColor} onClose={() => setCardDetail(null)} ariaLabel="Деталі задачі" zIndexClass="z-[110]"
        panelClassName="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#4b636d] bg-[#263940] p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-white">Деталі задачі</h2>
          <button type="button" aria-label="Закрити" onClick={() => setCardDetail(null)} className="rounded-lg p-2 text-slate-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <p className="whitespace-pre-wrap break-words text-base text-slate-100"><TaskText text={detailTodo.text} /></p>
        <p className="mt-2 text-xs text-slate-400">Створено · {formatCreatedAt(detailTodo.createdAt)}</p>
        {detailTodo.plannedDate && <p className="text-xs text-slate-400">Заплановано · {detailTodo.plannedDate}</p>}
        <p className="mt-3 text-sm text-slate-400">{detailTodo.isCompleted ? 'Виконано' : 'Активна'} · {members.find(m => m.uid === detailTodo.assigneeId)?.displayName ?? 'Без виконавця'}</p>
        <button type="button" onClick={() => { setCardDetail(null); onOpenCard(detailCard.id); }}
          className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-teal-200">
          <FileText className="h-4 w-4" /> Перейти до нотатки · {detailCard.title}
        </button>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => { setPlanning(cardDetail); setCardDetail(null); }}
            className="rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-slate-200">Запланувати</button>
          <button type="button" onClick={() => { setAssigning(cardDetail); setCardDetail(null); }}
            className="rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-slate-200">Виконавець</button>
          {!detailTodo.isCompleted && <button type="button" onClick={() => {
            const row = rows.find(item => item.id === detailTodo.id && item.card?.id === detailCard.id);
            setCardDetail(null);
            if (row) void openReminder(row);
          }} className="rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-slate-200">Нагадування</button>}
          {!detailTodo.isCompleted && <button type="button" onClick={() => { setCardDetail(null); onPing(detailCard, detailTodo.id); }}
            className="rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-amber-300">Надіслати push</button>}
        </div>
        <TaskAttachments workspaceId={detailCard.workspaceId} taskKey={taskAttachmentKey(detailTodo.id, detailCard.id)} />
      </Modal>}
      {editing && <Modal onClose={() => setEditing(null)} ariaLabel="Деталі задачі" zIndexClass="z-[110]"
        panelClassName="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#4b636d] bg-[#263940] p-5 shadow-2xl">
        <form onSubmit={event => { event.preventDefault(); void run(async () => { await onSave(editing); setEditing(null); }); }}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-white">Деталі задачі</h2>
            <button type="button" aria-label="Закрити" onClick={() => setEditing(null)} className="rounded-lg p-2 text-slate-400 hover:text-white"><X className="h-5 w-5" /></button>
          </div>
          <p className="mb-2 text-xs text-slate-400">Створено · {formatCreatedAt(editing.createdAt)}</p>
          <input value={editing.text} onChange={event => setEditing({ ...editing, text: event.target.value })}
            className="mb-3 w-full rounded-lg bg-[#1b2b33] p-3 text-white" aria-label="Текст задачі" />
          {taskTextParts(editing.text).some(part => part.href) && <p className="mb-3 whitespace-pre-wrap break-words text-sm text-slate-200"><TaskText text={editing.text} /></p>}
          <p className="mb-1 text-xs text-slate-400">Нотатка</p>
          <OptionPicker label="Прикріпити до нотатки" className="mb-3 w-full" value={editing.noteId ?? ''}
            onChange={value => setEditing({ ...editing, noteId: value || null })}
            options={[{ value: '', label: 'Без нотатки' }, ...cards.map(card => ({ value: card.id, label: card.title }))]} />
          <OptionPicker label="Виконавець" value={editing.assigneeId ?? ''} onChange={value => setEditing({ ...editing, assigneeId: value || null })}
            options={[{ value: '', label: 'Без виконавця' }, ...members.map(m => ({ value: m.uid, label: m.displayName, avatar: m.photoURL, person: true }))]} />
          <div className="mt-4 flex justify-between gap-2">
            <button type="button" onClick={() => setPlanning({ id: editing.id, draft: true })} className="text-sm text-teal-300">Запланувати</button>
            <button type="button" onClick={() => { setDeleting({ id: editing.id }); setEditing(null); }} className="text-sm text-rose-400">Видалити</button>
            <button disabled={busy || !editing.text.trim()} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white">Зберегти</button>
          </div>
        </form>
        <TaskAttachments workspaceId={editing.workspaceId} taskKey={standaloneAttachmentKey(editing)} />
      </Modal>}
    </div>
  );
}
