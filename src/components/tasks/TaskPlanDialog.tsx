import { useState } from 'react';
import { localDateKey, relativeDateKey } from '../../lib/taskPlanning';
import { Modal } from '../ui/Modal';

export function TaskPlanDialog({ value, onSave, onClose }: {
  value?: string | null; onSave: (date: string | null) => void | Promise<void>; onClose: () => void;
}) {
  const [date, setDate] = useState(value || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <Modal ariaLabel="Запланувати задачу" onClose={onClose} zIndexClass="z-[120]">
    <h2 className="mb-3 text-lg font-semibold text-white">Запланувати задачу</h2>
    <p className="mb-3 text-sm text-slate-400">Дата визначає день у плані. Push-нагадування налаштовується окремо.</p>
    <label className="block text-sm text-slate-300">Дата
      <input type="date" value={date} onChange={event => setDate(event.target.value)}
        className="mt-1 block w-full rounded-lg border border-[#4b636d] bg-[#1b2b33] p-2 text-slate-100" />
    </label>
    <div className="mt-3 flex flex-wrap gap-2">
      {[['Сьогодні', localDateKey()], ['Завтра', relativeDateKey(1)], ['Без дати', '']].map(([label, key]) =>
        <button key={label} type="button" onClick={() => setDate(key)}
          className="rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-slate-200">{label}</button>)}
    </div>
    {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}
    <div className="mt-4 flex justify-end gap-3">
      <button type="button" onClick={onClose} className="text-sm text-slate-300">Скасувати</button>
      <button type="button" disabled={busy} onClick={() => {
        setBusy(true); setError('');
        void Promise.resolve().then(() => onSave(date || null)).then(onClose)
          .catch(() => setError('Не вдалося зберегти дату.')).finally(() => setBusy(false));
      }} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white disabled:opacity-50">Зберегти</button>
    </div>
  </Modal>;
}
