import { useCallback, useEffect, useState } from 'react';
import { loadReminders, removeReminder } from '../lib/reminders';

/**
 * Loads and manages per-todo reminder timestamps for a single card.
 */
export function useCardReminders(userId: string | null, cardId: string) {
  const [reminders, setReminders] = useState<Record<string, number>>({});
  const [reminderError, setReminderError] = useState('');
  const [reminderTodoId, setReminderTodoId] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!userId || !import.meta.env.VITE_PUSH_API_URL) return;
    let cancelled = false;
    void loadReminders(cardId)
      .then((next) => {
        if (!cancelled) setReminders(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [userId, cardId, version]);

  const refreshReminders = useCallback(() => {
    setVersion((v) => v + 1);
  }, []);

  const clearTodoReminder = useCallback(
    (todoId: string) => {
      if (!userId || !import.meta.env.VITE_PUSH_API_URL) return;
      void removeReminder(userId, cardId, todoId)
        .then(() => setVersion((v) => v + 1))
        .catch(() => {
          setReminderError('Не вдалося скасувати нагадування. Спробуй ще раз.');
        });
    },
    [userId, cardId],
  );

  return {
    reminders,
    reminderError,
    reminderTodoId,
    setReminderTodoId,
    refreshReminders,
    clearTodoReminder,
  };
}
