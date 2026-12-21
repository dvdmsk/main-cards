import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardPaste, FolderPlus, List, Network } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CanvasGraph } from './components/CanvasGraph';
import { CardDetailPanel } from './components/CardDetailPanel';
import { MobileListView } from './components/MobileListView';
import { PasteModal } from './components/PasteModal';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { SidebarTree } from './components/SidebarTree';
import { TopBar } from './components/TopBar';
import { useAuth } from './hooks/useAuth';
import { useCards } from './hooks/useCards';
import { DEFAULT_WORKSPACE_ID, useWorkspaces } from './hooks/useWorkspaces';
import { parsePastedPayload } from './lib/clipboard';
import { computeBranchStats } from './lib/tree';
import type { MobileViewMode, StatsScope } from './types/card';

export default function App() {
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
    addWorkspace,
    deleteWorkspace,
  } = useWorkspaces(user?.uid ?? null);

  const {
    cards,
    loading: cardsLoading,
    addCard,
    updateCard,
    updatePosition,
    deleteCard,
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
  const [pasteDefaultParentId, setPasteDefaultParentId] = useState<string | null>(
    null,
  );
  const [toast, setToast] = useState<string | null>(null);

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

  const handleSelectWorkspace = useCallback((wsId: string) => {
    setActiveWorkspaceId(wsId);
    setSelectedCardId(null);
    setMobileParentId(null);
  }, []);

  const handleAddWorkspace = useCallback(
    async (name: string) => {
      const created = await addWorkspace(name);
      setActiveWorkspaceId(created.id);
      setSelectedCardId(null);
      setMobileParentId(null);
      showToast(`Простір «${created.name}» створено`);
    },
    [addWorkspace, showToast],
  );

  const handleDeleteWorkspace = useCallback(
    async (wsId: string) => {
      await deleteWorkspace(wsId);
      if (currentWorkspaceId === wsId) {
        const remaining = workspaces.find((w) => w.id !== wsId);
        if (remaining) setActiveWorkspaceId(remaining.id);
        setSelectedCardId(null);
        setMobileParentId(null);
      }
      showToast('Простір видалено');
    },
    [currentWorkspaceId, deleteWorkspace, showToast, workspaces],
  );

  const handleSelectCard = useCallback((id: string) => {
    setSelectedCardId(id);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setSelectedCardId(null);
  }, []);

  const handleToggleSidebar = useCallback(() => {
    setSidebarOpen((v) => !v);
  }, []);

  const handleToggleStatsScope = useCallback(() => {
    setStatsScope((s) => (s === 'all' ? 'branch' : 'all'));
  }, []);

  const handleOpenPaste = useCallback(() => {
    setPasteDefaultParentId(selectedCardId ?? mobileParentId ?? null);
    setPasteModalOpen(true);
  }, [mobileParentId, selectedCardId]);

  const handleCreateChild = useCallback(
    async (parentId: string | null) => {
      const created = await addCard({
        workspaceId: currentWorkspaceId,
        parentId,
        title: 'Нова сторінка',
        contentMarkdown: '',
      });
      setSelectedCardId(created.id);
      showToast('Сторінку створено');
    },
    [addCard, currentWorkspaceId, showToast],
  );

  const handleDeleteCard = useCallback(
    async (id: string, mode: 'subtree' | 'reparent') => {
      await deleteCard(id, mode);
      if (selectedCardId === id) setSelectedCardId(null);
      if (mobileParentId === id) setMobileParentId(null);
      showToast('Сторінку видалено');
    },
    [deleteCard, mobileParentId, selectedCardId, showToast],
  );

  const handleResetWorkspaceLayout = useCallback(() => {
    resetPositions(currentWorkspaceId);
  }, [currentWorkspaceId, resetPositions]);

  // Instant Ctrl+V / Cmd+V anywhere outside form inputs creates a card in the active workspace
  useEffect(() => {
    const onWindowPaste = async (e: ClipboardEvent) => {
      if (pasteModalOpen) return;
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
      if (!rawHtml.trim() && !rawText.trim()) return;

      e.preventDefault();
      const parsed = parsePastedPayload(rawHtml, rawText);
      const created = await addCard({
        workspaceId: currentWorkspaceId,
        parentId: selectedCardId ?? mobileParentId ?? null,
        title: parsed.title,
        contentMarkdown: parsed.contentMarkdown,
        contentHtml: parsed.contentHtml,
      });
      setSelectedCardId(created.id);
      showToast('Збережено з буфера обміну');
    };

    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [
    addCard,
    currentWorkspaceId,
    mobileParentId,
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
        user={user}
        isFirebaseConfigured={isFirebaseConfigured}
        onSignIn={signInWithGoogle}
        onLogout={logout}
      />

      {/* Mobile workspace bar + view switcher (shown when viewing canvas/list, hidden inside full page) */}
      {!selectedCard && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#262d3d] bg-[#0d1017] px-3 py-2 md:hidden">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <select
              value={currentWorkspaceId}
              onChange={(e) => handleSelectWorkspace(e.target.value)}
              className="h-8 min-w-0 max-w-[160px] truncate rounded-lg border border-[#262d3d] bg-[#161b26] px-2 text-xs text-slate-200 outline-none"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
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
        {sidebarOpen && (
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
              onDeleteWorkspace={handleDeleteWorkspace}
              onSelectCard={handleSelectCard}
              onAddCard={handleCreateChild}
            />
          </div>
        )}

        {/* Main content area: either Full-Screen Card Page OR Canvas Graph / Mobile List */}
        <main className="relative min-w-0 flex-1 overflow-hidden">
          {authLoading || cardsLoading || workspacesLoading ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              Завантаження...
            </div>
          ) : selectedCard ? (
            <CardDetailPanel
              card={selectedCard}
              workspaceName={currentWorkspaceName}
              workspaceCards={workspaceCards}
              onClose={handleCloseDetail}
              onUpdate={updateCard}
              onAddChild={handleCreateChild}
              onDelete={handleDeleteCard}
              onSelectCard={handleSelectCard}
            />
          ) : (
            <>
              {/* Desktop Canvas Graph */}
              <div className="hidden h-full w-full md:block">
                <CanvasGraph
                  cards={workspaceCards}
                  selectedCardId={selectedCardId}
                  onSelectCard={handleSelectCard}
                  onAddChild={handleCreateChild}
                  onMoveNode={updatePosition}
                  onResetLayout={handleResetWorkspaceLayout}
                />
              </div>

              {/* Mobile: List or Canvas Graph */}
              <div className="h-full w-full md:hidden">
                {mobileView === 'list' ? (
                  <MobileListView
                    cards={workspaceCards}
                    currentParentId={mobileParentId}
                    stats={stats}
                    onNavigateParent={setMobileParentId}
                    onOpenCard={handleSelectCard}
                    onAddCard={handleCreateChild}
                  />
                ) : (
                  <CanvasGraph
                    cards={workspaceCards}
                    selectedCardId={selectedCardId}
                    onSelectCard={handleSelectCard}
                    onAddChild={handleCreateChild}
                    onMoveNode={updatePosition}
                    onResetLayout={handleResetWorkspaceLayout}
                  />
                )}
              </div>

              {/* Mobile floating Paste button */}
              <button
                type="button"
                onClick={handleOpenPaste}
                className="fixed bottom-5 right-4 z-30 inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-3 text-xs font-semibold text-white shadow-lg shadow-indigo-950/60 transition active:scale-95 md:hidden"
              >
                <ClipboardPaste className="h-4 w-4" />
                Вставити
              </button>
            </>
          )}
        </main>
      </div>

      {/* Paste modal */}
      <PasteModal
        open={pasteModalOpen}
        defaultParentId={pasteDefaultParentId}
        cards={workspaceCards}
        onClose={() => setPasteModalOpen(false)}
        onSave={async (payload) => {
          const created = await addCard({
            ...payload,
            workspaceId: currentWorkspaceId,
          });
          setSelectedCardId(created.id);
          showToast('Сторінку збережено');
        }}
      />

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
