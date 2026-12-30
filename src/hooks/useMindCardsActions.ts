import { useCallback, useState } from 'react';
import { removeCardReminders } from '../lib/reminders';
import { getSubtreeIds, isValidCardConnection } from '../lib/tree';
import type { CardItem, Workspace } from '../types/card';

interface UseMindCardsActionsOptions {
  cards: CardItem[];
  workspaceCards: CardItem[];
  workspaces: Workspace[];
  currentUserId: string | null;
  currentWorkspaceId: string;
  selectedCardId: string | null;
  mobileParentId: string | null;
  setSelectedCardId: (id: string | null) => void;
  setMobileParentId: (id: string | null) => void;
  selectWorkspace: (wsId: string) => void;
  addWorkspace: (name: string, onCreated?: (workspace: Workspace) => void) => Promise<Workspace>;
  renameWorkspace: (id: string, name: string) => Promise<void>;
  deleteWorkspace: (id: string) => Promise<void>;
  updateCard: (id: string, patch: Partial<CardItem>) => Promise<void>;
  deleteCard: (id: string, mode: 'subtree' | 'reparent') => Promise<void>;
  deleteWorkspaceCards: (workspaceId: string) => Promise<string[]>;
  showToast: (msg: string) => void;
}

/**
 * Encapsulates workspace/card mutation handlers and rename/delete confirmation modal state.
 */
export function useMindCardsActions({
  cards,
  workspaceCards,
  workspaces,
  currentUserId,
  currentWorkspaceId,
  selectedCardId,
  mobileParentId,
  setSelectedCardId,
  setMobileParentId,
  selectWorkspace,
  addWorkspace,
  renameWorkspace,
  deleteWorkspace,
  updateCard,
  deleteCard,
  deleteWorkspaceCards,
  showToast,
}: UseMindCardsActionsOptions) {
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'card' | 'workspace'; id: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null);

  const requestRenameWorkspace = useCallback((id: string, name: string) => {
    setRenameTarget({ id, name });
  }, []);

  const handleRenameWorkspace = useCallback(
    async (name: string) => {
      if (!renameTarget || !name.trim()) return;
      const target = renameTarget;
      setRenameTarget(null);
      try {
        await renameWorkspace(target.id, name);
        showToast('Назву розділу змінено');
      } catch {
        showToast('Не вдалося змінити назву розділу');
      }
    },
    [renameTarget, renameWorkspace, showToast],
  );

  const handleAddWorkspace = useCallback(
    async (name: string) => {
      try {
        await addWorkspace(name, (workspace) => {
          selectWorkspace(workspace.id);
          showToast(`Розділ «${workspace.name}» додано`);
        });
      } catch {
        showToast('Не вдалося зберегти розділ. Перевірте доступ до Firestore.');
      }
    },
    [addWorkspace, selectWorkspace, showToast],
  );

  const handleDeleteWorkspace = useCallback(
    async (wsId: string) => {
      const workspace = workspaces.find(item => item.id === wsId);
      if (!workspace || (currentUserId && workspace.userId !== currentUserId)) {
        showToast('Видалити розділ може лише його творець.');
        return;
      }
      let remaining = workspaces.find((workspace) => workspace.id !== wsId);
      try {
        if (!remaining) remaining = await addWorkspace('Основний розділ');
        const removedIds = await deleteWorkspaceCards(wsId);
        await Promise.all(
          removedIds.map((id) => removeCardReminders(id)),
        ).catch(() => showToast('Не вдалося скасувати частину нагадувань'));
        await deleteWorkspace(wsId);
      } catch (err) {
        console.error('Delete workspace failed:', err);
        const code = typeof err === 'object' && err && 'code' in err ? String(err.code) : '';
        showToast(code ? `Не вдалося видалити розділ (${code})` : 'Не вдалося завершити видалення розділу');
        return;
      }
      if (currentWorkspaceId === wsId && remaining) {
        selectWorkspace(remaining.id);
      }
      showToast('Розділ видалено');
    },
    [addWorkspace, currentUserId, currentWorkspaceId, deleteWorkspace, deleteWorkspaceCards, selectWorkspace, showToast, workspaces],
  );

  const handleConnectCards = useCallback(
    async (parentId: string, childId: string) => {
      if (!isValidCardConnection(workspaceCards, parentId, childId)) {
        showToast('Цей зв’язок створить цикл.');
        return;
      }
      const child = workspaceCards.find((card) => card.id === childId);
      if (!child || child.parentId === parentId) return;
      try {
        await updateCard(childId, { parentId });
        showToast('Нотатки з’єднано');
      } catch {
        showToast('Не вдалося з’єднати нотатки');
      }
    },
    [workspaceCards, updateCard, showToast],
  );

  const handleDisconnectCards = useCallback(
    async (parentId: string, childId: string) => {
      const child = workspaceCards.find((card) => card.id === childId);
      if (!child || child.parentId !== parentId) return;
      try {
        await updateCard(childId, { parentId: null });
        showToast('Зв’язок видалено');
      } catch {
        showToast('Не вдалося видалити зв’язок');
      }
    },
    [workspaceCards, updateCard, showToast],
  );

  const handleDeleteCard = useCallback(
    async (id: string, mode: 'subtree' | 'reparent') => {
      const removedIds = mode === 'subtree' ? [...getSubtreeIds(cards, id)] : [id];
      await deleteCard(id, mode);
      await Promise.all(removedIds.map(removeCardReminders)).catch(() =>
        showToast('Не вдалося скасувати частину нагадувань'),
      );
      if (selectedCardId === id) setSelectedCardId(null);
      if (mobileParentId === id) setMobileParentId(null);
      showToast('Сторінку видалено');
    },
    [cards, deleteCard, mobileParentId, selectedCardId, setMobileParentId, setSelectedCardId, showToast],
  );

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === 'card') await handleDeleteCard(deleteTarget.id, 'subtree');
      else await handleDeleteWorkspace(deleteTarget.id);
      setDeleteTarget(null);
    } catch {
      showToast('Не вдалося видалити. Спробуй ще раз.');
    } finally {
      setDeleting(false);
    }
  }, [deleteTarget, deleting, handleDeleteCard, handleDeleteWorkspace, showToast]);

  return {
    deleteTarget,
    setDeleteTarget,
    deleting,
    renameTarget,
    setRenameTarget,
    requestRenameWorkspace,
    handleRenameWorkspace,
    handleAddWorkspace,
    handleConnectCards,
    handleDisconnectCards,
    handleDeleteCard,
    confirmDelete,
  };
}
