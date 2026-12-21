import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { FolderPlus, List, Network } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CanvasGraph } from './components/CanvasGraph';
import { CardDetailPanel } from './components/CardDetailPanel';
import { MobileListView } from './components/MobileListView';
import { PasteModal } from './components/PasteModal';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { SidebarTree } from './components/SidebarTree';
import { TopBar } from './components/TopBar';
import { WorkspacePicker } from './components/WorkspacePicker';
import { playReminderSound, registerPush, removeCardReminders, unlockReminderSound } from './lib/reminders';
import { useAuth } from './hooks/useAuth';
import { useCards } from './hooks/useCards';
import { DEFAULT_WORKSPACE_ID, useWorkspaces } from './hooks/useWorkspaces';
import { compressImageToDataUrl, parsePastedPayload, readClipboardPayload, type ParsedClipboard } from './lib/clipboard';
import { computeBranchStats, createId, getSubtreeIds } from './lib/tree';
import type { MobileViewMode, StatsScope } from './types/card';

const desktopQuery = '(min-width: 768px)';
function subscribeDesktop(callback: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}
function getDesktopSnapshot() { return window.matchMedia(desktopQuery).matches; }

export default function App() {
  const isDesktop = useSyncExternalStore(subscribeDesktop, getDesktopSnapshot, () => true);
  const {
    user,
    loading: authLoading,
    authError,
    signingIn,
    isFirebaseConfigured,
    signInWithGoogle,
    logout,
  } = useAuth();

  const {
    workspaces,
    loading: workspacesLoading,
    error: workspacesError,
    addWorkspace,
    deleteWorkspace,
    renameWorkspace,
  } = useWorkspaces(user?.uid ?? null);

  const {
    cards,
    loading: cardsLoading,
    addCard,
    updateCard,
    updatePosition,
    deleteCard,
    deleteWorkspaceCards,
    resetPositions,
  } = useCards(user?.uid ?? null);

  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(
    DEFAULT_WORKSPACE_ID,
  );
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statsScope, setStatsScope] = useState<StatsScope>('all');
  const [mobileView, setMobileView] = useState<MobileViewMode>('list');
  const [mobileParentId, setMobileParentId] = useState<string | null>(null);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [clipboardMode, setClipboardMode] = useState(false);
  const [clipboardPayload, setClipboardPayload] = useState<ParsedClipboard | null>(null);
  const [readingClipboard, setReadingClipboard] = useState(false);
  const clipboardRequest = useRef(0);
  const [pasteDefaultParentId, setPasteDefaultParentId] = useState<string | null>(
    null,
  );
  const [toast, setToast] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'card' | 'workspace'; id: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const unlock = () => unlockReminderSound();
    const receive = (event: MessageEvent) => {
      if (event.data?.type === 'mindcards-reminder') playReminderSound();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    navigator.serviceWorker?.addEventListener('message', receive);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      navigator.serviceWorker?.removeEventListener('message', receive);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  }, []);

  // Ensure activeWorkspaceId always points to an existing workspace
  const resolvedWorkspace = useMemo(() => {
    const found = workspaces.find((w) => w.id === activeWorkspaceId);
    return found ?? workspaces[0] ?? null;
  }, [workspaces, activeWorkspaceId]);

  const currentWorkspaceId = resolvedWorkspace?.id ?? DEFAULT_WORKSPACE_ID;
  const currentWorkspaceName = resolvedWorkspace?.name ?? 'Основний простір';

  const workspaceCards = useMemo(
    () => cards.filter((c) => c.workspaceId === currentWorkspaceId),
    [cards, currentWorkspaceId],
  );

  const selectedCard = useMemo(
    () => workspaceCards.find((c) => c.id === selectedCardId) ?? null,
    [workspaceCards, selectedCardId],
  );

  const stats = useMemo(
    () =>
      computeBranchStats(
        workspaceCards,
        statsScope === 'branch' && selectedCard ? selectedCard.id : null,
      ),
    [workspaceCards, selectedCard, statsScope],
  );

  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const requestRenameWorkspace = useCallback((id: string, name: string) => {
    setRenameTarget({ id, name });
    setRenameValue(name);
  }, []);

  const handleRenameWorkspace = async () => {
    if (!renameTarget || !renameValue.trim()) return;
    const target = renameTarget;
    setRenameTarget(null);
    try {
      await renameWorkspace(target.id, renameValue);
      showToast('Назву простору змінено');
    } catch {
      showToast('Не вдалося змінити назву простору');
    }
  };

  const handleDisconnectCards = useCallback(async (parentId: string, childId: string) => {
    const child = workspaceCards.find((card) => card.id === childId);
    if (!child || child.parentId !== parentId) return;
    try {
      await updateCard(childId, { parentId: null });
      showToast('Зв’язок видалено');
    } catch {
      showToast('Не вдалося видалити зв’язок');
    }
  }, [workspaceCards, updateCard, showToast]);

  const handleSelectWorkspace = useCallback((wsId: string) => {
    setActiveWorkspaceId(wsId);
    setSelectedCardId(null);
    setMobileParentId(null);
  }, []);

  const handleAddWorkspace = useCallback(
    async (name: string) => {
      try {
        const created = await addWorkspace(name, (workspace) => {
          setActiveWorkspaceId(workspace.id);
          setSelectedCardId(null);
          setMobileParentId(null);
          showToast(`Простір «${workspace.name}» додано`);
        });
        void created;
      } catch {
        showToast('Не вдалося зберегти простір. Перевірте доступ до Firestore.');
      }
    },
    [addWorkspace, showToast],
  );

  const handleDeleteWorkspace = useCallback(
    async (wsId: string) => {
      let remaining = workspaces.find((workspace) => workspace.id !== wsId);
      try {
        if (!remaining) remaining = await addWorkspace('Основний простір');
        await deleteWorkspaceCards(wsId);
        await Promise.all(cards.filter((card) => card.workspaceId === wsId).map((card) => removeCardReminders(card.id)))
          .catch(() => showToast('Не вдалося скасувати частину нагадувань'));
        await deleteWorkspace(wsId);
      } catch {
        showToast('Не вдалося завершити видалення простору');
        return;
      }
      if (currentWorkspaceId === wsId) {
        if (remaining) setActiveWorkspaceId(remaining.id);
        setSelectedCardId(null);
        setMobileParentId(null);
      }
      showToast('Простір видалено');
    },
    [addWorkspace, cards, currentWorkspaceId, deleteWorkspace, deleteWorkspaceCards, showToast, workspaces],
  );

  const handleSelectCard = useCallback((id: string) => {
    setSelectedCardId(id);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const id = url.searchParams.get('reminderCard');
    const workspace = url.searchParams.get('workspace');
    if (!id || !cards.some((card) => card.id === id)) return;
    if (workspace) setActiveWorkspaceId(workspace);
    setSelectedCardId(id);
    url.searchParams.delete('reminderCard');
    url.searchParams.delete('workspace');
    window.history.replaceState(null, '', url);
  }, [cards]);

  const handleCloseDetail = useCallback(() => {
    setSelectedCardId(null);
  }, []);

  const handleToggleSidebar = useCallback(() => {
    setSidebarOpen((v) => !v);
  }, []);

  const handleToggleStatsScope = useCallback(() => {
    setStatsScope((s) => (s === 'all' ? 'branch' : 'all'));
  }, []);

  const handleCloseCreate = useCallback(() => {
    clipboardRequest.current += 1;
    setReadingClipboard(false);
    setPasteModalOpen(false);
  }, []);

  const handleOpenPaste = useCallback(async () => {
    const request = ++clipboardRequest.current;
    setClipboardPayload(null);
    setClipboardMode(true);
    setPasteDefaultParentId(null);
    setPasteModalOpen(true);
    setReadingClipboard(true);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const payload = await Promise.race([
        readClipboardPayload(),
        new Promise<null>((resolve) => { timeout = setTimeout(() => resolve(null), 30000); }),
      ]);
      if (request === clipboardRequest.current) setClipboardPayload(payload);
    } catch {
      if (request === clipboardRequest.current) {
        showToast('Встав текст у поле вручну.');
      }
    } finally {
      clearTimeout(timeout);
      if (request === clipboardRequest.current) setReadingClipboard(false);
    }
  }, [showToast]);

  const handleManualPaste = useCallback(() => {
    clipboardRequest.current += 1;
    setReadingClipboard(false);
  }, []);

  const handleCreateChild = useCallback((parentId: string | null) => {
    clipboardRequest.current += 1;
    setReadingClipboard(false);
    setClipboardMode(false);
    setClipboardPayload(null);
    setPasteDefaultParentId(parentId);
    setPasteModalOpen(true);
  }, []);

  const handleConnectCards = useCallback(async (parentId: string, childId: string) => {
    if (parentId === childId || getSubtreeIds(workspaceCards, childId).has(parentId)) {
      showToast('Цей зв’язок створить цикл.');
      return;
    }
    const child = workspaceCards.find((card) => card.id === childId);
    if (!child || child.parentId === parentId) return;
    try {
      await updateCard(childId, { parentId });
      showToast('Карточки з’єднано');
    } catch {
      showToast('Не вдалося з’єднати карточки');
    }
  }, [workspaceCards, updateCard, showToast]);

  const handleDeleteCard = useCallback(
    async (id: string, mode: 'subtree' | 'reparent') => {
      const removedIds = mode === 'subtree' ? [...getSubtreeIds(cards, id)] : [id];
      await deleteCard(id, mode);
      await Promise.all(removedIds.map(removeCardReminders)).catch(() => showToast('Не вдалося скасувати частину нагадувань'));
      if (selectedCardId === id) setSelectedCardId(null);
      if (mobileParentId === id) setMobileParentId(null);
      showToast('Сторінку видалено');
    },
    [cards, deleteCard, mobileParentId, selectedCardId, showToast],
  );

  const handleRequestDelete = useCallback((id: string) => {
    setDeleteTarget({ kind: 'card', id });
  }, []);

  const handleRequestDeleteWorkspace = useCallback((id: string) => {
    setDeleteTarget({ kind: 'workspace', id });
  }, []);

  const confirmDelete = async () => {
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
  };

  const handleResetWorkspaceLayout = useCallback(() => {
    resetPositions(currentWorkspaceId);
  }, [currentWorkspaceId, resetPositions]);

  // Open the same save dialog for native paste outside form fields.
  useEffect(() => {
    const onWindowPaste = async (e: ClipboardEvent) => {
      if (pasteModalOpen || selectedCardId) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const rawHtml = e.clipboardData?.getData('text/html') ?? '';
      const rawText = e.clipboardData?.getData('text/plain') ?? '';
      const image = Array.from(e.clipboardData?.files ?? []).find((file) => file.type.startsWith('image/'));
      if (!rawHtml.trim() && !rawText.trim() && image) {
        e.preventDefault();
        try {
          const dataUrl = await compressImageToDataUrl(image);
          setClipboardPayload({
            title: 'Зображення', contentMarkdown: '', contentHtml: '',
            images: [{ id: createId(), dataUrl, name: image.name }],
          });
          setClipboardMode(true);
          setPasteDefaultParentId(null);
          setPasteModalOpen(true);
        } catch {
          showToast('Не вдалося прочитати зображення.');
        }
        return;
      }
      if (!rawHtml.trim() && !rawText.trim()) return;

      e.preventDefault();
      setClipboardPayload(parsePastedPayload(rawHtml, rawText));
      setClipboardMode(true);
      setPasteDefaultParentId(null);
      setPasteModalOpen(true);
    };

    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [
    pasteModalOpen,
    selectedCardId,
    showToast,
  ]);

  if (isFirebaseConfigured && authLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0d1017] text-xs text-slate-400">
        Перевірка авторизації...
      </div>
    );
  }

  if (isFirebaseConfigured && !user) {
    return (
      <>
        <AuthGate onSignIn={signInWithGoogle} signingIn={signingIn} error={authError} />
        <PwaUpdateBanner />
      </>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0d1017] text-slate-100">
      <TopBar
        stats={stats}
        statsScope={statsScope}
        onToggleStatsScope={handleToggleStatsScope}
        hasSelectedCard={Boolean(selectedCard)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onToggleSidebar={handleToggleSidebar}
        onOpenPaste={handleOpenPaste}
        onEnableNotifications={() => {
          if (!user) return;
          unlockReminderSound();
          void registerPush(user.uid).then(() => showToast('Push увімкнено на цьому пристрої'))
            .catch((cause: unknown) => showToast(cause instanceof Error ? cause.message : 'Не вдалося увімкнути push'));
        }}
        user={user}
        isFirebaseConfigured={isFirebaseConfigured}
        onSignIn={signInWithGoogle}
        onLogout={logout}
      />

      {renameTarget && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4" onClick={() => setRenameTarget(null)}>
          <form role="dialog" aria-modal="true" aria-label="Перейменувати простір"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => { if (event.key === 'Escape') setRenameTarget(null); }}
            onSubmit={(event) => { event.preventDefault(); void handleRenameWorkspace(); }}
            className="w-full max-w-sm rounded-2xl border border-[#343d50] bg-[#161b26] p-5 shadow-2xl">
            <h2 className="mb-4 text-lg font-semibold text-white">Перейменувати простір</h2>
            <input autoFocus value={renameValue} onChange={(event) => setRenameValue(event.target.value)}
              aria-label="Назва простору" className="w-full rounded-lg border border-[#343d50] bg-[#0f131b] px-3 py-2 text-white outline-indigo-500" />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setRenameTarget(null)} className="rounded-lg px-3 py-2 text-sm text-slate-300">Скасувати</button>
              <button type="submit" disabled={!renameValue.trim()} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white disabled:opacity-50">Зберегти</button>
            </div>
          </form>
        </div>
      )}

      {workspacesError && (
        <div role="alert" className="shrink-0 border-b border-amber-700/50 bg-amber-950/60 px-4 py-2 text-sm text-amber-100">
          {workspacesError}
        </div>
      )}

      {/* Mobile workspace bar + view switcher (shown when viewing canvas/list, hidden inside full page) */}
      {!isDesktop && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#262d3d] bg-[#0d1017] px-3 py-2 md:hidden">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <WorkspacePicker
              workspaces={workspaces}
              selectedId={currentWorkspaceId}
              onSelect={handleSelectWorkspace}
              onRename={requestRenameWorkspace}
              onDelete={handleRequestDeleteWorkspace}
            />
            <button
              type="button"
              onClick={() => {
                const name = window.prompt('Назва нового простору:');
                if (name?.trim()) handleAddWorkspace(name.trim());
              }}
              title="Новий простір"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#262d3d] bg-[#161b26] text-slate-300"
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="inline-flex shrink-0 rounded-xl border border-[#262d3d] bg-[#161b26] p-0.5">
            <button
              type="button"
              onClick={() => setMobileView('list')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                mobileView === 'list'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Список
            </button>
            <button
              type="button"
              onClick={() => setMobileView('graph')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                mobileView === 'graph'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400'
              }`}
            >
              <Network className="h-3.5 w-3.5" />
              Граф
            </button>
          </div>
        </div>
      )}

      {/* Main workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop left collapsible sidebar (Workspaces + Tree) */}
        {sidebarOpen && isDesktop && (
          <div className="hidden h-full md:flex">
            <SidebarTree
              workspaces={workspaces}
              activeWorkspaceId={currentWorkspaceId}
              allCards={cards}
              workspaceCards={workspaceCards}
              selectedCardId={selectedCardId}
              searchQuery={searchQuery}
              onSelectWorkspace={handleSelectWorkspace}
              onAddWorkspace={handleAddWorkspace}
              onDeleteWorkspace={handleRequestDeleteWorkspace}
              onRenameWorkspace={requestRenameWorkspace}
              onSelectCard={handleSelectCard}
              onAddCard={handleCreateChild}
              onDeleteCard={handleRequestDelete}
            />
          </div>
        )}

        {/* Main content area: either Full-Screen Card Page OR Canvas Graph / Mobile List */}
        <main className="relative min-w-0 flex-1 overflow-hidden">
          {authLoading || cardsLoading || workspacesLoading ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              Завантаження...
            </div>
          ) : (
            <>
              {!isDesktop && mobileView === 'list' ? (
                <MobileListView
                  cards={workspaceCards}
                  currentParentId={mobileParentId}
                  stats={stats}
                  onNavigateParent={setMobileParentId}
                  onOpenCard={handleSelectCard}
                  onAddCard={handleCreateChild}
                  onDeleteCard={handleRequestDelete}
                />
              ) : (
                <CanvasGraph
                  cards={workspaceCards}
                  selectedCardId={null}
                  onSelectCard={handleSelectCard}
                  onAddChild={handleCreateChild}
                  onDeleteCard={handleRequestDelete}
                  onConnectCards={handleConnectCards}
                  onDisconnectCards={handleDisconnectCards}
                  onMoveNode={updatePosition}
                  onResetLayout={handleResetWorkspaceLayout}
                />
              )}
            </>
          )}
        </main>
      </div>

      {selectedCard && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 sm:p-5"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !pasteModalOpen && !event.defaultPrevented) handleCloseDetail();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) handleCloseDetail();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Редагування карточки"
            className="h-full w-full overflow-hidden bg-[#0d1017] shadow-2xl sm:h-[min(90vh,900px)] sm:max-w-5xl sm:rounded-2xl sm:border sm:border-[#262d3d]"
          >
            <CardDetailPanel
              key={selectedCard.id}
              card={selectedCard}
              userId={user?.uid ?? null}
              workspaceName={currentWorkspaceName}
              workspaceCards={workspaceCards}
              onClose={handleCloseDetail}
              onUpdate={updateCard}
              onAddChild={handleCreateChild}
              onDelete={handleDeleteCard}
              onSelectCard={handleSelectCard}
            />
          </div>
        </div>
      )}

      {/* Paste modal */}
      <PasteModal
        open={pasteModalOpen}
        defaultParentId={pasteDefaultParentId}
        cards={workspaceCards}
        workspaces={workspaces}
        defaultWorkspaceId={currentWorkspaceId}
        clipboardMode={clipboardMode}
        readingClipboard={readingClipboard}
        onManualPaste={handleManualPaste}
        clipboardPayload={clipboardPayload}
        onClose={handleCloseCreate}
        onSave={async (payload) => {
          const created = await addCard({
            ...payload,
            workspaceId: payload.workspaceId,
          });
          handleSelectWorkspace(payload.workspaceId);
          setSelectedCardId(created.id);
          showToast('Сторінку збережено');
        }}
      />

      {deleteTarget && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4">
          <div role="alertdialog" aria-modal="true" aria-label="Підтвердження видалення"
            className="w-full max-w-sm rounded-2xl border border-[#343d50] bg-[#161b26] p-5 shadow-2xl">
            <h2 className="text-lg font-semibold text-white">
              {deleteTarget.kind === 'card' ? 'Видалити карточку?' : 'Видалити простір?'}
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              {deleteTarget.kind === 'card'
                ? 'Карточку та всі дочірні карточки буде видалено.'
                : 'Простір та всі його карточки буде видалено. Якщо це останній простір, буде створено новий порожній.'} Цю дію неможливо скасувати.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" disabled={deleting} onClick={() => setDeleteTarget(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-[#262d3d]">Скасувати</button>
              <button type="button" disabled={deleting} onClick={() => void confirmDelete()}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                {deleting ? 'Видалення…' : 'Видалити'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast notification */}
      {toast && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-emerald-500/30 bg-[#161b26] px-4 py-2 text-xs font-medium text-emerald-300 shadow-xl">
          {toast}
        </div>
      )}

      {/* PWA auto-update prompt */}
      <PwaUpdateBanner />
    </div>
  );
}
