import { useState } from 'react';
import {
  playReminderSound,
  removeReminder,
  saveReminder,
  unlockReminderSound,
} from '../../lib/reminders';
import { Modal } from '../ui/Modal';
import { ReminderCalendar } from './ReminderCalendar';

interface ReminderDialogProps {
  userId: string | null;
  cardId: string;
  workspaceId: string;
  todoId: string;
  text: string;
  dueAt?: number;
  targetUid?: string | null;
  targetName?: string;
  itemKind?: 'card' | 'task';
  legacyOrigin?: { cardId: string; todoId: string };
  onClose: () => void;
}

export function ReminderDialog({
  userId,
  cardId,
  workspaceId,
  todoId,
  text,
  dueAt,
  targetUid,
  targetName,
  itemKind = 'card',
  legacyOrigin,
  onClose,
}: ReminderDialogProps) {
  const [date, setDate] = useState(() => {
    const initial = new Date(dueAt ?? Date.now() + 3600000);
    initial.setSeconds(0, 0);
    return initial;
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!userId) {
      setError('Увійди через Google, щоб зберігати нагадування.');
      return;
    }
    unlockReminderSound();
    setBusy(true);
    try {
      await saveReminder(userId, cardId, workspaceId, todoId, date.getTime(), text, targetUid, itemKind);
      if (legacyOrigin) await removeReminder(userId, legacyOrigin.cardId, legacyOrigin.todoId);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не вдалося зберегти нагадування.');
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (!userId) return;
    setBusy(true);
    try {
      await removeReminder(userId, cardId, todoId);
      if (legacyOrigin) await removeReminder(userId, legacyOrigin.cardId, legacyOrigin.todoId);
      onClose();
    } catch {
      setError('Не вдалося скасувати нагадування.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      onClose={onClose}
      ariaLabel="Нагадування"
      zIndexClass="z-[120]"
      backdropClassName="bg-black/65 p-4"
      panelClassName="max-h-[95dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-[#4b636d] bg-[#263940] p-5 text-slate-100 shadow-2xl"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <h2 className="text-lg font-semibold">Запланувати нагадування</h2>
        {targetName && (
          <p className="mt-1 text-xs text-indigo-300">Кому: {targetName}</p>
        )}
        <p className="my-3 break-words text-sm text-slate-300">{text}</p>
        <ReminderCalendar value={date} onChange={setDate} />
        <p className="mt-2 text-center text-xs text-slate-400">
          {date.toLocaleString('uk-UA', { dateStyle: 'medium', timeStyle: 'short' })}
        </p>
        <button
          type="button"
          onClick={() => {
            unlockReminderSound();
            setTimeout(playReminderSound, 100);
          }}
          className="mt-3 text-sm text-indigo-300"
        >
          Перевірити звук
        </button>
        <p className="mt-2 text-xs text-slate-400">
          Для push дозволь сповіщення. Фоновий звук залежить від пристрою.
        </p>
        {error && (
          <p role="alert" className="mt-2 text-sm text-rose-400">
            {error}
          </p>
        )}
        <div className="sticky bottom-0 mt-4 flex flex-wrap justify-end gap-2 border-t border-[#4b636d] bg-[#263940] py-3">
          {dueAt && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void cancel()}
              className="text-sm text-rose-400"
            >
              Скасувати нагадування
            </button>
          )}
          <button type="button" onClick={onClose} className="text-sm text-slate-300">
            Закрити
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            {busy ? 'Збереження…' : 'Зберегти нагадування'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
