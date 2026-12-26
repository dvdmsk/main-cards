import { useEffect } from 'react';
import { playReminderSound, unlockReminderSound } from '../lib/reminders';
import type { CardItem } from '../types/card';

interface UseReminderNotificationsOptions {
  cards: CardItem[];
  onSelectWorkspace: (workspaceId: string) => void;
  onSelectCard: (cardId: string) => void;
}

/**
 * Handles reminder audio unlocking, service worker reminder messages, and URL deep-linking.
 */
export function useReminderNotifications({
  cards,
  onSelectWorkspace,
  onSelectCard,
}: UseReminderNotificationsOptions) {
  useEffect(() => {
    const unlock = () => unlockReminderSound();
    const receive = (event: MessageEvent) => {
      if (event.data?.type === 'mindcards-reminder') playReminderSound();
    };
    window.addEventListener('click', unlock, { once: true });
    window.addEventListener('touchend', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    navigator.serviceWorker?.addEventListener('message', receive);
    return () => {
      window.removeEventListener('click', unlock);
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('keydown', unlock);
      navigator.serviceWorker?.removeEventListener('message', receive);
    };
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const id = url.searchParams.get('reminderCard');
    const workspace = url.searchParams.get('workspace');
    if (!id || !cards.some((card) => card.id === id)) return;
    if (workspace) onSelectWorkspace(workspace);
    onSelectCard(id);
    url.searchParams.delete('reminderCard');
    url.searchParams.delete('workspace');
    window.history.replaceState(null, '', url);
  }, [cards, onSelectCard, onSelectWorkspace]);
}
