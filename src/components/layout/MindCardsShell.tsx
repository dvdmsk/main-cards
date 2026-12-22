import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { useCards } from '../../hooks/useCards';
import { useClipboardPaste } from '../../hooks/useClipboardPaste';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { useMindCardsActions } from '../../hooks/useMindCardsActions';
import { useReminderNotifications } from '../../hooks/useReminderNotifications';
import { useToast } from '../../hooks/useToast';
import { useWorkspaceInvite } from '../../hooks/useWorkspaceInvite';
import { useWorkspaceSession } from '../../hooks/useWorkspaceSession';
import { DEFAULT_WORKSPACE_ID, useWorkspaces } from '../../hooks/useWorkspaces';
import { registerPush, unlockReminderSound } from '../../lib/reminders';
import { computeBranchStats } from '../../lib/tree';
import type { WorkspaceMember } from '../../types/card';
import { AssetLoadBoundary } from './AssetLoadBoundary';
import { CardDetailModal } from '../card-detail/CardDetailModal';
import { MobileListView } from '../list-view/MobileListView';
import { DeleteConfirmModal } from '../modals/DeleteConfirmModal';
import { Modal } from '../ui/Modal';
import { PasteModal } from '../paste/PasteModal';
import { SidebarTree } from '../sidebar/SidebarTree';
import { Toast } from '../ui/Toast';
import { MobileWorkspaceBar } from '../workspace/MobileWorkspaceBar';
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
  const isDesktop = useIsDesktop();
  const { toast, showToast } = useToast();
  const session = useWorkspaceSession();
  const [membersWorkspaceId, setMembersWorkspaceId] = useState<string | null>(null);
  const [leaveWorkspaceId, setLeaveWorkspaceId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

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
    error: workspacesError,
    addWorkspace,
    deleteWorkspace,
    renameWorkspace,
    createInviteLink,
    joinByInvite,
    removeMember,
    leaveWorkspace,
  } = useWorkspaces(currentMember);

  const workspaceIds = useMemo(() => workspaces.map((w) => w.id), [workspaces]);

  const {
    cards,
    loading: cardsLoading,
    addCard,
    updateCard,
    updatePosition,
    deleteCard,
    deleteWorkspaceCards,
    resetPositions,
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

  const currentWorkspaceId = resolvedWorkspace?.id ?? DEFAULT_WORKSPACE_ID;
  const currentWorkspaceName = resolvedWorkspace?.name ?? 'Основний простір';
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
    disabled: Boolean(session.selectedCardId),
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

  const membersModalWorkspace = membersWorkspaceId
    ? workspaces.find((w) => w.id === membersWorkspaceId) ?? null
    : null;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0d1017] text-slate-100">
      <TopBar
        stats={stats}
        statsScope={session.statsScope}
        onToggleStatsScope={session.toggleStatsScope}
        hasSelectedCard={Boolean(selectedCard)}
        searchQuery={session.searchQuery}
        onSearchChange={session.setSearchQuery}
        onToggleSidebar={session.toggleSidebar}
        onOpenPaste={clipboard.handleOpenPaste}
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
          ariaLabel="Вихід зі спільного простору" zIndexClass="z-[110]">
          <h2 className="text-lg font-semibold text-white">Вийти з простору?</h2>
          <p className="mt-2 text-sm text-slate-400">
            Простір «{workspaces.find(w => w.id === leaveWorkspaceId)?.name}» зникне з твого списку. Для інших учасників він залишиться.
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
                showToast('Ти вийшов зі спільного простору');
              }).catch(() => showToast('Не вдалося вийти з простору')).finally(() => setLeaving(false));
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

      {!isDesktop && (
        <MobileWorkspaceBar
          workspaces={workspaces}
          currentUserId={user?.uid ?? null}
          onLeaveWorkspace={setLeaveWorkspaceId}
          selectedWorkspaceId={currentWorkspaceId}
          mobileView={session.mobileView}
          onSelectWorkspace={session.selectWorkspace}
          onAddWorkspace={actions.handleAddWorkspace}
          onRenameWorkspace={actions.requestRenameWorkspace}
          onDeleteWorkspace={(id) => actions.setDeleteTarget({ kind: 'workspace', id })}
          onManageMembers={setMembersWorkspaceId}
          onChangeMobileView={session.setMobileView}
        />
      )}

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {session.sidebarOpen && isDesktop && (
          <div className="hidden h-full md:flex">
            <SidebarTree
              workspaces={workspaces}
              currentUserId={user?.uid ?? null}
              onLeaveWorkspace={setLeaveWorkspaceId}
              activeWorkspaceId={currentWorkspaceId}
              allCards={cards}
              workspaceCards={workspaceCards}
              selectedCardId={session.selectedCardId}
              searchQuery={session.searchQuery}
              onSelectWorkspace={session.selectWorkspace}
              onAddWorkspace={actions.handleAddWorkspace}
              onDeleteWorkspace={(id) => actions.setDeleteTarget({ kind: 'workspace', id })}
              onRenameWorkspace={actions.requestRenameWorkspace}
              onManageMembers={setMembersWorkspaceId}
              onSelectCard={session.setSelectedCardId}
              onAddCard={clipboard.handleCreateChild}
              onDeleteCard={(id) => actions.setDeleteTarget({ kind: 'card', id })}
            />
          </div>
        )}

        <main className="relative h-full min-w-0 flex-1 overflow-hidden">
          {cardsLoading || workspacesLoading ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              Завантаження...
            </div>
          ) : !isDesktop && session.mobileView === 'list' ? (
            <MobileListView
              cards={workspaceCards}
              currentParentId={session.mobileParentId}
              stats={stats}
              onNavigateParent={session.setMobileParentId}
              onOpenCard={session.setSelectedCardId}
              onAddCard={clipboard.handleCreateChild}
              onDeleteCard={(id) => actions.setDeleteTarget({ kind: 'card', id })}
            />
          ) : (
            <AssetLoadBoundary>
            <Suspense fallback={<div className="flex h-full items-center justify-center text-xs text-slate-400">Завантаження полотна...</div>}>
            <CanvasGraph
              cards={workspaceCards}
              selectedCardId={null}
              onSelectCard={session.setSelectedCardId}
              onAddChild={clipboard.handleCreateChild}
              onDeleteCard={(id) => actions.setDeleteTarget({ kind: 'card', id })}
              onConnectCards={actions.handleConnectCards}
              onDisconnectCards={actions.handleDisconnectCards}
              onMoveNode={updatePosition}
              onResetLayout={() => resetPositions(currentWorkspaceId)}
            />
            </Suspense>
            </AssetLoadBoundary>
          )}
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
          onAddChild={clipboard.handleCreateChild}
          onDelete={actions.handleDeleteCard}
          onSelectCard={session.setSelectedCardId}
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
          const created = await addCard({
            ...payload,
            workspaceId: payload.workspaceId,
          });
          session.selectWorkspace(payload.workspaceId);
          session.setSelectedCardId(created.id);
          showToast('Сторінку збережено');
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
