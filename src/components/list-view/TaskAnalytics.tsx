import type { CardItem } from '../../types/card';
import type { StandaloneTask } from '../../hooks/useStandaloneTasks';
import { Modal } from '../ui/Modal';

export function TaskAnalytics({ cards, tasks, userId, workspaceName, error, onClose }: {
  cards: CardItem[];
  tasks: StandaloneTask[];
  userId: string | null;
  workspaceName: string;
  error: string;
  onClose: () => void;
}) {
  const all = [...tasks, ...cards.flatMap(card => card.todos)];
  const completed = all.filter(task => task.isCompleted).length;
  const mine = all.filter(task => task.isCompleted && task.completedBy === userId && userId);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const count = mine.filter(task => task.completedAt && new Date(task.completedAt).toDateString() === date.toDateString()).length;
    return { date, count };
  });
  const max = Math.max(1, ...days.map(day => day.count));
  return <Modal onClose={onClose} ariaLabel="Статистика задач" zIndexClass="z-[110]"
    panelClassName="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#4b636d] bg-[#263940] p-5 shadow-2xl">
    <h2 className="text-lg font-semibold text-white">Статистика задач</h2>
    <p className="mt-1 text-sm text-slate-400">Простір «{workspaceName}»</p>
    {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}
    <div className="mt-4 grid grid-cols-2 gap-2">
      <div className="rounded-xl bg-[#1b2b33] p-3"><p className="text-xs text-slate-400">Виконано у просторі</p><p className="mt-1 text-2xl font-semibold text-emerald-400">{completed}/{all.length}</p></div>
      <div className="rounded-xl bg-[#1b2b33] p-3"><p className="text-xs text-slate-400">Виконано мною</p><p className="mt-1 text-2xl font-semibold text-indigo-300">{mine.length}</p></div>
    </div>
    <h3 className="mt-5 text-sm font-semibold text-slate-200">Мої виконання за 7 днів</h3>
    <div className="mt-3 flex items-end gap-2" aria-label="Виконання за днями">
      {days.map(({ date, count }) => <div key={date.toISOString()} className="flex min-w-0 flex-1 flex-col items-center gap-1">
        <span className="text-xs text-slate-300">{count}</span>
        <div className="flex h-20 w-full items-end rounded-md bg-[#1b2b33]"><div className="w-full rounded-md bg-indigo-500" style={{ height: count ? (count / max * 100) + '%' : '0%' }} /></div>
        <span className="text-[10px] text-slate-400">{date.toLocaleDateString('uk-UA', { weekday: 'short' })}</span>
      </div>)}
    </div>
    <p className="mt-3 text-xs text-slate-500">Враховано останнє зафіксоване виконання кожної задачі. Старі задачі без дати не входять у графік.</p>
    <button type="button" onClick={onClose} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white">Закрити</button>
  </Modal>;
}
