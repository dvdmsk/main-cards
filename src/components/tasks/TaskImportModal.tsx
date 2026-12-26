import { useLayoutEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { CardItem } from '../../types/card';
import { taskImportItems } from '../../lib/taskPlanning';
import { Modal } from '../ui/Modal';
import { OptionPicker } from '../ui/OptionPicker';

function TaskDraftField({ value, index, onChange, onRemove, onPaste }: {
  value: string; index: number; onChange: (value: string) => void; onRemove: () => void;
  onPaste: (items: string[]) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const field = ref.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = field.scrollHeight + 'px';
  }, [value]);
  return <div className="flex items-start gap-2 rounded-xl border border-[#4b636d] bg-[#1b2b33] p-2.5">
    <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-teal-500/15 text-xs font-medium text-teal-300">{index + 1}</span>
    <textarea ref={ref} value={value} rows={1} aria-label={'Текст задачі ' + (index + 1)}
      onChange={event => onChange(event.target.value)}
      onPaste={event => {
        const raw = event.clipboardData.getData('text/plain');
        const html = event.clipboardData.getData('text/html');
        const items = taskImportItems(raw, html);
        if (items.length > 1) { event.preventDefault(); onPaste(items); }
      }}
      className="min-w-0 flex-1 resize-none overflow-hidden bg-transparent py-1 text-sm leading-6 text-slate-100 outline-none" />
    <button type="button" onClick={onRemove} aria-label={'Прибрати задачу ' + (index + 1)}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"><X className="h-4 w-4" /></button>
  </div>;
}

export function TaskImportModal({ initialText, cards, initialCardId, initialDate, onImport, onClose }: {
  initialText: string; cards: CardItem[]; initialCardId?: string; initialDate?: string;
  onImport: (items: string[], cardId: string | null, date: string | null) => Promise<void>; onClose: () => void;
}) {
  const [drafts, setDrafts] = useState<string[]>(() => {
    const items = taskImportItems(initialText);
    return items.length ? items : [''];
  });
  const [cardId, setCardId] = useState(initialCardId ?? '');
  const [date, setDate] = useState(initialDate ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const items = drafts.map(item => item.trim()).filter(Boolean);
  return <Modal onClose={onClose} ariaLabel="Вставити задачі" zIndexClass="z-[110]"
    panelClassName="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#4b636d] bg-[#263940] p-5 shadow-2xl">
    <h2 className="text-lg font-semibold text-white">Вставити задачі</h2>
    <p className="mb-3 mt-1 text-xs text-slate-400">Окремих задач · {items.length}</p>
    <div className="space-y-2">
      {drafts.map((draft, index) => <TaskDraftField key={index} value={draft} index={index}
        onChange={value => setDrafts(previous => previous.map((item, i) => i === index ? value : item))}
        onRemove={() => setDrafts(previous => previous.filter((_, i) => i !== index))}
        onPaste={items => setDrafts(previous => [...previous.slice(0, index), ...items, ...previous.slice(index + 1)])} />)}
    </div>
    <button type="button" onClick={() => setDrafts(previous => [...previous, ''])}
      className="my-3 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-teal-300 hover:bg-teal-500/10"><Plus className="h-4 w-4" /> Додати рядок</button>
    <p className="mb-1 text-xs text-slate-400">Додати до</p>
    <OptionPicker label="Нотатка для задач" className="w-full" value={cardId} onChange={setCardId}
      options={[{ value: '', label: 'Без нотатки' }, ...cards.map(card => ({ value: card.id, label: card.title }))]} />
    <label className="mt-3 block text-xs text-slate-400">День виконання
      <input type="date" value={date} onChange={event => setDate(event.target.value)}
        className="mt-1 block w-full rounded-lg border border-[#4b636d] bg-[#1b2b33] p-2 text-slate-100" />
    </label>
    {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}
    <div className="mt-4 flex justify-end gap-3">
      <button type="button" onClick={onClose} className="text-sm text-slate-300">Скасувати</button>
      <button type="button" disabled={busy || !items.length} onClick={() => {
        setBusy(true); setError('');
        void onImport(items, cardId || null, date || null).then(onClose)
          .catch(() => setError('Не вдалося додати задачі. Перевір список перед повторною спробою.'))
          .finally(() => setBusy(false));
      }} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white disabled:opacity-50">Додати задачі</button>
    </div>
  </Modal>;
}
