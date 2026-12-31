import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { useCards } from '../../hooks/useCards';
import { useClipboardPaste } from '../../hooks/useClipboardPaste';
import { useBackLayer } from '../../hooks/useBackStack';
import { useMindCardsActions } from '../../hooks/useMindCardsActions';
import { useReminderNotifications } from '../../hooks/useReminderNotifications';
import { useToast } from '../../hooks/useToast';
import { useWorkspaceInvite } from '../../hooks/useWorkspaceInvite';
import { useWorkspaceSession } from '../../hooks/useWorkspaceSession';
import { DEFAULT_WORKSPACE_ID, useWorkspaces } from '../../hooks/useWorkspaces';
import { registerPush, removeReminder, sendNudge, sendTaskNudge, unlockReminderSound } from '../../lib/reminders';
import { computeBranchStats, createId } from '../../lib/tree';
import { readTaskClipboard } from '../../lib/taskPlanning';
import { detachNoteTask } from '../../lib/detachTask';
import { consumeSharedPayload } from '../../lib/shareTarget';
import { addTaskAttachment, readAttachmentFile } from '../../lib/taskAttachments';
import {
  applyWorkspaceThemeColor,
  DEFAULT_WORKSPACE_COLOR,
  writeCachedThemeColor,
} from '../../lib/workspaceTheme';
import type { CardItem, TaskStats, WorkspaceMember } from '../../types/card';
import { AssetLoadBoundary } from './AssetLoadBoundary';
import { CardDetailModal } from '../card-detail/CardDetailModal';
import { MobileListView } from '../list-view/MobileListView';
import { TaskAnalytics } from '../list-view/TaskAnalytics';
import { UnifiedTasksView } from '../list-view/UnifiedTasksView';
import { useStandaloneTasks } from '../../hooks/useStandaloneTasks';
import { ApiCommandsModal } from '../modals/ApiCommandsModal';
import { DeleteConfirmModal } from '../modals/DeleteConfirmModal';
import { Modal } from '../ui/Modal';
import { PasteModal } from '../paste/PasteModal';
import { Toast } from '../ui/Toast';
import { MobileWorkspaceBar } from '../workspace/MobileWorkspaceBar';
import { WorkspaceSettingsModal } from '../workspace/WorkspaceSettingsModal';
import { RenameWorkspaceModal } from '../workspace/RenameWorkspaceModal';
import { WorkspaceMembersModal } from '../workspace/WorkspaceMembersModal';
import { TopBar } from './TopBar';

const CanvasGraph = lazy(() => import('../canvas/CanvasGraph').then(module => ({ default: module.CanvasGraph })));

interface MindCardsShellProps {
  user: User | null;
  isFirebaseConfigured: boolean;
  onSignIn: () => void;
  onLogout: () => void;
}

export function MindCardsShell({
  user,
  isFirebaseConfigured,
  onSignIn,
  onLogout,
}: MindCardsShellProps) {
  const { toast, showToast } = useToast();
  const session = useWorkspaceSession(user?.uid ?? null);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [taskPaste, setTaskPaste] = useState<string | null>(null);
  const [taskScopeStats, setTaskScopeStats] = useState<TaskStats | null>(null);
  const [membersWorkspaceId, setMembersWorkspaceId] = useState<string | null>(null);
  const [leaveWorkspaceId, setLeaveWorkspaceId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [view, setView] = useState<'cards' | 'tasks' | 'graph'>(() => new URL(window.location.href).searchParams.has('task') ? 'tasks' : 'cards');
  const viewHistoryRef = useRef<Array<'cards' | 'tasks' | 'graph'>>([]);
  const navigateView = useCallback((next: 'cards' | 'tasks' | 'graph') => {
    setView((prev) => {
      if (prev === next) return prev;
      viewHistoryRef.current.push(prev);
      if (viewHistoryRef.current.length > 10) viewHistoryRef.current.shift();
      return next;
    });
  }, []);
  useBackLayer(view !== 'cards', () => {
    const prev = viewHistoryRef.current.pop() ?? 'cards';
    setView(prev);
  });

  const currentMember = useMemo<WorkspaceMember | null>(
    () =>
      user
        ? {
            uid: user.uid,
            displayName: user.displayName || user.email || 'Користувач',
            email: user.email ?? undefined,
            photoURL: user.photoURL ?? undefined,
          }
        : null,
    [user],
  );

  const {
    workspaces,
    loading: workspacesLoading,
    loadedScope: workspaceLoadedScope,
    error: workspacesError,
    addWorkspace,
    deleteWorkspace,
    renameWorkspace,
    createInviteLink,
    joinByInvite,
    removeMember,
    leaveWorkspace,
  } = useWorkspaces(currentMember);

  const [workspaceSettingsOpen, setWorkspaceSettingsOpen] = useState(false);
  const [apiCommandsOpen, setApiCommandsOpen] = useState(false);
  const [draftNewCard, setDraftNewCard] = useState<CardItem | null>(null);
  const validatedWorkspaceScope = useRef<string | null>(null);
  useEffect(() => {
    const scope = user?.uid ?? 'local';
    if (workspacesLoading || workspaceLoadedScope !== scope || !workspaces.length || validatedWorkspaceScope.current === scope) return;
    validatedWorkspaceScope.current = scope;
    if (!workspaces.some(workspace => workspace.id === session.activeWorkspaceId)) {
      session.setActiveWorkspaceId(workspaces[0].id);
    }
  }, [user?.uid, workspacesLoading, workspaceLoadedScope, workspaces, session.activeWorkspaceId, session.setActiveWorkspaceId]);

  const workspaceIds = useMemo(() => workspaces.map((w) => w.id), [workspaces]);

  const {
    cards,
    loading: cardsLoading,
    addCard,
    updateCard,
    updatePosition,
    updateCardLayouts,
    deleteCard,
    deleteWorkspaceCards,
  } = useCards(user?.uid ?? null, workspaceIds,
    workspaces.find((w) => w.id === session.activeWorkspaceId)?.id ?? workspaces[0]?.id);

  const handleJoinedInvite = useCallback(
    (workspaceId: string, workspaceName: string) => {
      session.selectWorkspace(workspaceId);
      showToast(`Ти приєднався до «${workspaceName}»`);
    },
    [session, showToast],
  );

  useWorkspaceInvite({
    enabled: Boolean(user),
    joinByInvite,
    onJoined: handleJoinedInvite,
    onError: showToast,
  });

  const resolvedWorkspace = useMemo(
    () => workspaces.find((w) => w.id === session.activeWorkspaceId) ?? workspaces[0] ?? null,
    [workspaces, session.activeWorkspaceId],
  );

  useEffect(() => {
    const url = new URL(window.location.href);
    const workspace = url.searchParams.get('workspace');
    if (url.searchParams.has('task') && workspace && workspaces.some(w => w.id === workspace) && session.activeWorkspaceId !== workspace) {
      session.selectWorkspace(workspace);
    }
  }, [workspaces, session.activeWorkspaceId, session.selectWorkspace]);

  const currentWorkspaceId = resolvedWorkspace?.id ?? DEFAULT_WORKSPACE_ID;
  useLayoutEffect(() => {
    if (!resolvedWorkspace) return;
    const color = resolvedWorkspace.appearance?.color ?? DEFAULT_WORKSPACE_COLOR;
    applyWorkspaceThemeColor(color);
    writeCachedThemeColor(color);
  }, [resolvedWorkspace]);
  const currentWorkspaceName = resolvedWorkspace?.name ?? 'Основний розділ';
  const standalone = useStandaloneTasks(resolvedWorkspace?.id, user?.uid ?? null, view === 'tasks' || view === 'graph' || analyticsOpen);
  const currentWorkspaceMembers = useMemo(
    () => (resolvedWorkspace ? Object.values(resolvedWorkspace.members) : []),
    [resolvedWorkspace],
  );

  const workspaceCards = useMemo(
    () => cards.filter((c) => c.workspaceId === currentWorkspaceId),
    [cards, currentWorkspaceId],
  );

  const selectedCard = useMemo(
    () => workspaceCards.find((c) => c.id === session.selectedCardId) ?? null,
    [workspaceCards, session.selectedCardId],
  );

  const stats = useMemo(
    () =>
      computeBranchStats(
        workspaceCards,
        session.statsScope === 'branch' && selectedCard ? selectedCard.id : null,
      ),
    [workspaceCards, selectedCard, session.statsScope],
  );

  const clipboard = useClipboardPaste({
    disabled: Boolean(session.selectedCardId) || view === 'tasks',
    onError: showToast,
  });

  useReminderNotifications({
    cards,
    onSelectWorkspace: session.setActiveWorkspaceId,
    onSelectCard: session.setSelectedCardId,
  });

  const actions = useMindCardsActions({
    cards,
    workspaceCards,
    workspaces,
    currentUserId: user?.uid ?? null,
    currentWorkspaceId,
    selectedCardId: session.selectedCardId,
    mobileParentId: session.mobileParentId,
    setSelectedCardId: session.setSelectedCardId,
    setMobileParentId: session.setMobileParentId,
    selectWorkspace: session.selectWorkspace,
    addWorkspace,
    renameWorkspace,
    deleteWorkspace,
    updateCard,
    deleteCard,
    deleteWorkspaceCards,
    showToast,
  });

  const openNewCard = useCallback((parentId: string | null) => {
    const now = new Date().toISOString();
    setDraftNewCard({
      id: createId(),
      userId: user?.uid ?? 'local-demo',
      workspaceId: currentWorkspaceId,
      parentId,
      order: workspaceCards.filter(c => (c.parentId ?? null) === parentId).length,
      title: '',
      contentMarkdown: '',
      contentHtml: '',
      todos: [],
      links: [],
      images: [],
      createdAt: now,
      copiedAt: now,
      updatedAt: now,
    });
  }, [user?.uid, currentWorkspaceId, workspaceCards]);

  const sharedHandledRef = useRef(false);
  useEffect(() => {
    if (sharedHandledRef.current || workspacesLoading || !currentWorkspaceId) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('shared') !== '1') return;
    sharedHandledRef.current = true;
    url.searchParams.delete('shared');
    window.history.replaceState(null, '', url);
    void (async () => {
      const payload = await consumeSharedPayload();
      if (!payload) return;
      const cardId = createId();
      const now = new Date().toISOString();
      const parts = [payload.text, payload.url].filter(Boolean);
      for (const sharedFile of payload.files) {
        try {
          const fileObj = new File([sharedFile.blob], sharedFile.name, { type: sharedFile.type });
          const content = await readAttachmentFile(fileObj);
          await addTaskAttachment(currentWorkspaceId, {
            taskKey: `note:${cardId}`,
            kind: 'file',
            name: sharedFile.name.slice(0, 200),
            mime: sharedFile.type || 'application/octet-stream',
            content,
          });
        } catch {
          // Ignore files exceeding size limit or unreadable blobs
        }
      }
      setDraftNewCard({
        id: cardId,
        userId: user?.uid ?? 'local-demo',
        workspaceId: currentWorkspaceId,
        parentId: null,
        order: workspaceCards.length,
        title: payload.title || (payload.url ? 'Спільне посилання' : ''),
        contentMarkdown: parts.join('\n\n'),
        contentHtml: '',
        todos: [],
        links: [],
        images: [],
        createdAt: now,
        copiedAt: now,
        updatedAt: now,
      });
      showToast('Отримано з меню «Поділитися»');
    })();
  }, [workspacesLoading, currentWorkspaceId, user?.uid, workspaceCards.length, showToast]);

  const membersModalWorkspace = membersWorkspaceId
    ? workspaces.find((w) => w.id === membersWorkspaceId) ?? null
    : null;

  return (
    <div className="app-aurora flex h-screen flex-col overflow-hidden text-slate-100">
      <div aria-hidden="true" className="aurora-detail" />
      <TopBar
        stats={view === 'tasks' && taskScopeStats ? taskScopeStats : stats}
        statsScope={session.statsScope}
        onToggleStatsScope={() => navigateView('tasks')}
        hasSelectedCard={view !== 'tasks' && Boolean(selectedCard)}
        searchQuery={session.searchQuery}
        onSearchChange={session.setSearchQuery}
        onToggleSidebar={session.toggleSidebar}
        onOpenPaste={() => {
          if (view === 'tasks') {
            // Start the clipboard read directly in the user gesture.
            void readTaskClipboard().then(content => setTaskPaste(content))
              .catch(() => setTaskPaste(''));
            return;
          }
          // Open full note editor immediately prefilled with raw clipboard text (preserves HTML/CSS & Markdown).
          const openWithText = (raw: string) => {
            const now = new Date().toISOString();
            const trimmed = raw.trim();
            const title = trimmed && !/^<!doctype|^<html|^<style/i.test(trimmed)
              ? trimmed.split('\n')[0].replace(/^#+\s*/, '').slice(0, 64)
              : '';
            setDraftNewCard({
              id: createId(),
              userId: user?.uid ?? 'local-demo',
              workspaceId: currentWorkspaceId,
              parentId: null,
              order: workspaceCards.length,
              title,
              contentMarkdown: raw,
              contentHtml: '',
              todos: [],
              links: [],
              images: [],
              createdAt: now,
              copiedAt: now,
              updatedAt: now,
            });
          };
          if (navigator.clipboard?.readText) {
            void navigator.clipboard.readText()
              .then(text => openWithText(text))
              .catch(() => openNewCard(null));
          } else {
            openNewCard(null);
          }
        }}
        onHome={() => {
          setView('cards');
          session.setMobileParentId(null);
          session.setSelectedCardId(null);
          session.setSearchQuery('');
        }}
        onOpenAnalytics={() => setAnalyticsOpen(true)}
        onOpenApiCommands={() => setApiCommandsOpen(true)}
        onEnableNotifications={() => {
          if (!user) return;
          unlockReminderSound();
          void registerPush(user.uid)
            .then(() => showToast('Push увімкнено на цьому пристрої'))
            .catch((cause: unknown) =>
              showToast(cause instanceof Error ? cause.message : 'Не вдалося увімкнути push'),
            );
        }}
        user={user}
        isFirebaseConfigured={isFirebaseConfigured}
        onSignIn={onSignIn}
        onLogout={onLogout}
      />

      {workspaceSettingsOpen && <WorkspaceSettingsModal workspaces={workspaces} selectedId={currentWorkspaceId}
        userId={user?.uid ?? null} onClose={() => setWorkspaceSettingsOpen(false)}
        onSelect={session.selectWorkspace}
        onCreate={async (name, appearance) => {
          const ws = await addWorkspace(name, undefined, appearance);
          session.selectWorkspace(ws.id);
          setWorkspaceSettingsOpen(false);
        }}
        onSave={async (id, name, appearance) => {
          await renameWorkspace(id, name, appearance);
          setWorkspaceSettingsOpen(false);
        }}
        onShare={id => { setWorkspaceSettingsOpen(false); setMembersWorkspaceId(id); }}
        onDelete={id => { setWorkspaceSettingsOpen(false); actions.setDeleteTarget({ kind: 'workspace', id }); }}
        onLeave={id => { setWorkspaceSettingsOpen(false); setLeaveWorkspaceId(id); }}
      />}
      {actions.renameTarget && (
        <RenameWorkspaceModal
          initialName={actions.renameTarget.name}
          onCancel={() => actions.setRenameTarget(null)}
          onSave={(name) => void actions.handleRenameWorkspace(name)}
        />
      )}

      {membersModalWorkspace && (
        <WorkspaceMembersModal
          workspace={membersModalWorkspace}
          currentUserId={user?.uid ?? null}
          onCreateInviteLink={createInviteLink}
          onRemoveMember={removeMember}
          onClose={() => setMembersWorkspaceId(null)}
          onToast={showToast}
        />
      )}

      {leaveWorkspaceId && (
        <Modal onClose={() => { if (!leaving) setLeaveWorkspaceId(null); }}
          ariaLabel="Вихід зі спільного розділу" zIndexClass="z-[110]">
          <h2 className="text-lg font-semibold text-white">Вийти з розділу?</h2>
          <p className="mt-2 text-sm text-slate-400">
            Розділ «{workspaces.find(w => w.id === leaveWorkspaceId)?.name}» зникне з твого списку. Для інших учасників він залишиться.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" disabled={leaving} onClick={() => setLeaveWorkspaceId(null)}
              className="rounded-lg px-3 py-2 text-sm text-slate-300">Скасувати</button>
            <button type="button" disabled={leaving} onClick={() => {
              setLeaving(true);
              void leaveWorkspace(leaveWorkspaceId).then(() => {
                const remaining = workspaces.find(w => w.id !== leaveWorkspaceId);
                if (currentWorkspaceId === leaveWorkspaceId && remaining) session.selectWorkspace(remaining.id);
                setLeaveWorkspaceId(null);
                showToast('Ти вийшов зі спільного розділу');
              }).catch(() => showToast('Не вдалося вийти з розділу')).finally(() => setLeaving(false));
            }} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
              {leaving ? 'Вихід…' : 'Вийти'}
            </button>
          </div>
        </Modal>
      )}

      {workspacesError && (
        <div
          role="alert"
          className="shrink-0 border-b border-amber-700/50 bg-amber-950/60 px-4 py-2 text-sm text-amber-100"
        >
          {workspacesError}
        </div>
      )}

      <MobileWorkspaceBar
        onOpenSettings={() => setWorkspaceSettingsOpen(true)}
        workspaces={workspaces}
        currentUserId={user?.uid ?? null}
        onLeaveWorkspace={setLeaveWorkspaceId}
        selectedWorkspaceId={currentWorkspaceId}
        onSelectWorkspace={session.selectWorkspace}
        onAddWorkspace={actions.handleAddWorkspace}
        onRenameWorkspace={actions.requestRenameWorkspace}
        onDeleteWorkspace={(id) => actions.setDeleteTarget({ kind: 'workspace', id })}
        onManageMembers={setMembersWorkspaceId}
        activeView={view}
        onSelectView={navigateView}
      />

      {analyticsOpen && <TaskAnalytics cards={workspaceCards} tasks={standalone.tasks} userId={user?.uid ?? null}
        workspaceName={currentWorkspaceName} error={standalone.error} onClose={() => setAnalyticsOpen(false)} />}
      {apiCommandsOpen && (
        <ApiCommandsModal
          workspace={{
            id: currentWorkspaceId,
            name: currentWorkspaceName,
            appearance: workspaces.find(w => w.id === currentWorkspaceId)?.appearance,
          }}
          cards={workspaceCards}
          tasks={standalone.tasks}
          executorDeps={{
            workspaceId: currentWorkspaceId,
            cards: workspaceCards,
            tasks: standalone.tasks,
            addCard,
            updateCard,
            deleteCard,
            deleteWorkspaceCards,
            saveTask: standalone.save,
            deleteTask: standalone.remove,
          }}
          onClose={() => setApiCommandsOpen(false)}
          onToast={showToast}
        />
      )}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <main className="relative h-full min-w-0 flex-1 overflow-hidden">
          <div className="flex h-full min-h-0 flex-col">
          <div className="min-h-0 flex-1">
          {view === 'tasks' ? (
            <div className="h-full">
              <UnifiedTasksView key={currentWorkspaceId} cards={workspaceCards} tasks={standalone.tasks}
                members={currentWorkspaceMembers} userId={user?.uid ?? null} error={standalone.error}
                searchQuery={session.searchQuery}
                onSearchChange={session.setSearchQuery}
                onAdd={standalone.add} onAddMany={standalone.addMany} onSave={standalone.save} onDelete={standalone.remove}
                pasteText={taskPaste} onPasteTasks={setTaskPaste} onClosePaste={() => setTaskPaste(null)}
                onScopeStats={setTaskScopeStats}
                onUpdateCard={updateCard} onOpenCard={session.setSelectedCardId} onError={showToast}
                onPingStandalone={task => {
                  if (!user || !task.assigneeId) return;
                  void sendTaskNudge(user.uid, task.assigneeId, task.id, task.workspaceId, task.text)
                    .then(result => showToast(result.ok ? 'Пінг надіслано' : 'Не вдалося доставити пінг'))
                    .catch(() => showToast('Не вдалося надіслати пінг'));
                }}
                onPing={(card, id) => {
                  const todo = card.todos.find(t => t.id === id);
                  if (!user || !todo?.assigneeId) return;
                  void sendNudge(user.uid, todo.assigneeId, card.id, card.workspaceId, todo.text, currentMember?.displayName ?? 'Учасник')
                    .then(result => showToast(result.ok ? 'Пінг надіслано' : 'Не вдалося доставити пінг'))
                    .catch(() => showToast('Не вдалося надіслати пінг'));
                }} />
            </div>
          ) : cardsLoading || workspacesLoading ? (
            <div role="status" aria-label="Завантаження" className="flex h-full items-center justify-center">
              <span
                className="h-8 w-8 animate-spin rounded-full border-2"
                style={{
                  borderColor: 'color-mix(in srgb, var(--ui-accent, var(--workspace-color, #14a890)) 25%, transparent)',
                  borderTopColor: 'color-mix(in srgb, var(--ui-accent, var(--workspace-color, #14a890)) 55%, white)',
                }}
              />
            </div>
          ) : view === 'cards' ? (
            <MobileListView
              cards={workspaceCards}
              currentParentId={session.mobileParentId}
              stats={stats}
              searchQuery={session.searchQuery}
              onSearchChange={session.setSearchQuery}
              onNavigateParent={session.setMobileParentId}
              onOpenCard={session.setSelectedCardId}
              onAddCard={openNewCard}
              onDeleteCard={(id) => actions.setDeleteTarget({ kind: 'card', id })}
              onUpdateCard={updateCard}
            />
          ) : (
            <AssetLoadBoundary>
            <Suspense fallback={
              <div role="status" aria-label="Завантаження полотна" className="flex h-full items-center justify-center">
                <span
                  className="h-8 w-8 animate-spin rounded-full border-2"
                  style={{
                    borderColor: 'color-mix(in srgb, var(--ui-accent, var(--workspace-color, #14a890)) 25%, transparent)',
                    borderTopColor: 'color-mix(in srgb, var(--ui-accent, var(--workspace-color, #14a890)) 55%, white)',
                  }}
                />
              </div>
            }>
            <CanvasGraph
              cards={workspaceCards}
              tasks={standalone.tasks}
              members={currentWorkspaceMembers}
              userId={user?.uid ?? null}
              taskError={standalone.error}
              onSaveTask={standalone.save}
              onAddTask={standalone.add}
              onDetachTask={(card, todoId) => detachNoteTask(card, todoId, user?.uid ?? null, standalone.save, standalone.remove, updateCard)}
              onDeleteTask={async task => {
                if (task.cardId) {
                  const card = workspaceCards.find(item => item.id === task.cardId);
                  if (!card) throw new Error('Нотатку не знайдено.');
                  await updateCard(card.id, { todos: card.todos.filter(todo => todo.id !== task.id) });
                } else await standalone.remove(task.id);
                if (user && import.meta.env.VITE_PUSH_API_URL) {
                  try {
                    await removeReminder(user.uid, task.cardId ?? task.id, task.cardId ? task.id : 'standalone');
                    const origin = standalone.tasks.find(item => item.id === task.id)?.reminderOrigin;
                    if (!task.cardId && origin) await removeReminder(user.uid, origin.cardId, origin.todoId);
                  } catch { showToast('Задачу видалено, але нагадування не вдалося скасувати.'); }
                }
              }}
              onUpdateCard={updateCard}
              onError={showToast}
              selectedCardId={null}
              onSelectCard={session.setSelectedCardId}
              onAddChild={openNewCard}
              onConnectCards={actions.handleConnectCards}
              onDisconnectCards={actions.handleDisconnectCards}
              onMoveNode={updatePosition}
              onApplyCardLayouts={updateCardLayouts}
            />
            </Suspense>
            </AssetLoadBoundary>
          )}
          </div>
          </div>
        </main>
      </div>

      {selectedCard && (
        <CardDetailModal
          card={selectedCard}
          userId={user?.uid ?? null}
          currentUserName={currentMember?.displayName}
          workspaceName={currentWorkspaceName}
          workspaceCards={workspaceCards}
          workspaceMembers={currentWorkspaceMembers}
          blockEscapeClose={clipboard.pasteModalOpen}
          onClose={() => session.setSelectedCardId(null)}
          onUpdate={updateCard}
          onAddChild={openNewCard}
          onDelete={actions.handleDeleteCard}
          onSelectCard={session.setSelectedCardId}
          onToast={showToast}
        />
      )}

      {draftNewCard && (
        <CardDetailModal
          card={draftNewCard}
          isNew
          userId={user?.uid ?? null}
          currentUserName={currentMember?.displayName}
          workspaceName={currentWorkspaceName}
          workspaceCards={workspaceCards}
          workspaceMembers={currentWorkspaceMembers}
          blockEscapeClose={clipboard.pasteModalOpen}
          onClose={() => setDraftNewCard(null)}
          onUpdate={async (_id, patch) => {
            const created = await addCard({
              id: draftNewCard.id,
              workspaceId: currentWorkspaceId,
              parentId: draftNewCard.parentId,
              title: (patch.title ?? draftNewCard.title).trim() || 'Нова нотатка',
              contentMarkdown: patch.contentMarkdown ?? draftNewCard.contentMarkdown ?? '',
              contentHtml: patch.contentHtml ?? draftNewCard.contentHtml ?? '',
              images: patch.images ?? draftNewCard.images ?? [],
            });
            const extra: Partial<CardItem> = {};
            const todos = patch.todos ?? draftNewCard.todos;
            const links = patch.links ?? draftNewCard.links;
            const graphColor = patch.graphColor ?? draftNewCard.graphColor;
            const graphVisual = patch.graphVisual ?? draftNewCard.graphVisual;
            if (todos?.length) extra.todos = todos;
            if (links?.length) extra.links = links;
            if (graphColor) extra.graphColor = graphColor;
            if (graphVisual) extra.graphVisual = graphVisual;
            if (Object.keys(extra).length > 0) await updateCard(created.id, extra, currentWorkspaceId);
            setDraftNewCard(null);
            showToast('Нотатку створено');
          }}
          onAddChild={openNewCard}
          onDelete={async () => setDraftNewCard(null)}
          onSelectCard={(id) => {
            setDraftNewCard(null);
            session.setSelectedCardId(id);
          }}
          onToast={showToast}
        />
      )}

      <PasteModal
        open={clipboard.pasteModalOpen}
        defaultParentId={clipboard.pasteDefaultParentId}
        cards={workspaceCards}
        workspaces={workspaces}
        defaultWorkspaceId={currentWorkspaceId}
        clipboardMode={clipboard.clipboardMode}
        readingClipboard={clipboard.readingClipboard}
        onManualPaste={clipboard.handleManualPaste}
        clipboardPayload={clipboard.clipboardPayload}
        onClose={clipboard.handleCloseCreate}
        onSave={async (payload) => {
          await addCard({
            ...payload,
            workspaceId: payload.workspaceId,
          });
          session.selectWorkspace(payload.workspaceId);
          showToast('Нотатку збережено');
        }}
      />

      {actions.deleteTarget && (
        <DeleteConfirmModal
          kind={actions.deleteTarget.kind}
          deleting={actions.deleting}
          onCancel={() => actions.setDeleteTarget(null)}
          onConfirm={() => void actions.confirmDelete()}
        />
      )}

      <Toast message={toast} />
    </div>
  );
}
