import { useState } from 'react';
import type { CardItem } from '../../types/card';
import { taskImportItems } from '../../lib/taskPlanning';
import { Modal } from '../ui/Modal';
import { OptionPicker } from '../ui/OptionPicker';

export function TaskImportModal({ initialText, cards, initialCardId, initialDate, onImport, onClose }: {
  initialText: string; cards: CardItem[]; initialCardId?: string; initialDate?: string;
  onImport: (items: string[], cardId: string | null, date: string | null) => Promise<void>; onClose: () => void;
}) {
  const [text, setText] = useState(initialText);
  const [cardId, setCardId] = useState(initialCardId ?? '');
  const [date, setDate] = useState(initialDate ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const items = taskImportItems(text);
  return <Modal onClose={onClose} ariaLabel="Вставити задачі" zIndexClass="z-[110]"
    panelClassName="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#4b636d] bg-[#263940] p-5 shadow-2xl">
    <h2 className="mb-3 text-lg font-semibold text-white">Вставити задачі</h2>
    <textarea value={text} onChange={event => setText(event.target.value)} placeholder="Встав текст або нумерований список"
      onPaste={event => {
        const html = event.clipboardData.getData('text/html');
        const raw = event.clipboardData.getData('text/plain');
        const items = taskImportItems(raw, html);
        if (items.length > 1) { event.preventDefault(); setText(items.map(item => '- ' + item).join('\n')); }
      }}
      rows={7} className="w-full rounded-lg border border-[#4b636d] bg-[#1b2b33] p-3 text-sm text-white" />
    <p className="mb-3 text-xs text-slate-400">Буде створено задач: {items.length}</p>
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
