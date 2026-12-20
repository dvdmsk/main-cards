import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardPaste, List, Network } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CanvasGraph } from './components/CanvasGraph';
import { CardDetailPanel } from './components/CardDetailPanel';
import { MobileListView } from './components/MobileListView';
import { PasteModal } from './components/PasteModal';
import { SidebarTree } from './components/SidebarTree';
import { TopBar } from './components/TopBar';
import { useAuth } from './hooks/useAuth';
import { useCards } from './hooks/useCards';
import { parsePastedPayload } from './lib/clipboard';
import { computeBranchStats } from './lib/tree';
import type { MobileViewMode, StatsScope } from './types/card';

export default function App() {
  const {
    user,
    loading: authLoading,
    authError,
    isFirebaseConfigured,
    signInWithGoogle,
    logout,
  } = useAuth();

  const {
    cards,
    loading: cardsLoading,
    addCard,
    updateCard,
    updatePosition,
    deleteCard,
    resetPositions,
  } = useCards(user?.uid ?? null);

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statsScope, setStatsScope] = useState<StatsScope>('all');
  const [mobileView, setMobileView] = useState<MobileViewMode>('list');
  const [mobileParentId, setMobileParentId] = useState<string | null>(null);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteDefaultParentId, setPasteDefaultParentId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  }, []);

  const selectedCard = useMemo(
    () => cards.find((c) => c.id === selectedCardId) ?? null,
    [cards, selectedCardId],
  );

  const stats = useMemo(
    () =>
      computeBranchStats(
        cards,
        statsScope === 'branch' && selectedCard ? selectedCard.id : null,
      ),
    [cards, selectedCard, statsScope],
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
        parentId,
        title: 'Нова карточка',
        contentMarkdown: '',
      });
      setSelectedCardId(created.id);
      showToast('Карточку створено');
    },
    [addCard, showToast],
  );

  const handleDeleteCard = useCallback(
    async (id: string, mode: 'subtree' | 'reparent') => {
      await deleteCard(id, mode);
      if (selectedCardId === id) setSelectedCardId(null);
      if (mobileParentId === id) setMobileParentId(null);
      showToast('Карточку видалено');
    },
    [deleteCard, mobileParentId, selectedCardId, showToast],
  );

  // Instant Ctrl+V / Cmd+V anywhere outside form inputs creates a card preserving markup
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
  }, [addCard, mobileParentId, pasteModalOpen, selectedCardId, showToast]);

  // If Firebase is configured and user is not logged in, show Google sign-in gate
  if (isFirebaseConfigured && !authLoading && !user) {
    return <AuthGate onSignIn={signInWithGoogle} error={authError} />;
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

      {/* Mobile view switcher: Список | Граф */}
      <div className="flex shrink-0 justify-center border-b border-[#262d3d] bg-[#0d1017] px-3 py-2 md:hidden">
        <div className="inline-flex rounded-xl border border-[#262d3d] bg-[#161b26] p-0.5">
          <button
            type="button"
            onClick={() => setMobileView('list')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-medium transition ${
              mobileView === 'list'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Список
          </button>
          <button
            type="button"
            onClick={() => setMobileView('graph')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-medium transition ${
              mobileView === 'graph'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Network className="h-3.5 w-3.5" />
            Граф
          </button>
        </div>
      </div>

      {/* Main workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop left collapsible tree sidebar */}
        {sidebarOpen && (
          <div className="hidden h-full md:flex">
            <SidebarTree
              cards={cards}
              selectedCardId={selectedCardId}
              searchQuery={searchQuery}
              onSelectCard={handleSelectCard}
              onAddCard={handleCreateChild}
            />
          </div>
        )}

        {/* Center area */}
        <main className="relative min-w-0 flex-1 overflow-hidden">
          {authLoading || cardsLoading ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              Завантаження карточок...
            </div>
          ) : (
            <>
              {/* Desktop always shows Canvas Graph */}
              <div className="hidden h-full w-full md:block">
                <CanvasGraph
                  cards={cards}
                  selectedCardId={selectedCardId}
                  onSelectCard={handleSelectCard}
                  onAddChild={handleCreateChild}
                  onMoveNode={updatePosition}
                  onResetLayout={resetPositions}
                />
              </div>

              {/* Mobile toggles between Drill-down List and Canvas Graph */}
              <div className="h-full w-full md:hidden">
                {mobileView === 'list' ? (
                  <MobileListView
                    cards={cards}
                    currentParentId={mobileParentId}
                    stats={stats}
                    onNavigateParent={setMobileParentId}
                    onOpenCard={handleSelectCard}
                    onAddCard={handleCreateChild}
                  />
                ) : (
                  <CanvasGraph
                    cards={cards}
                    selectedCardId={selectedCardId}
                    onSelectCard={handleSelectCard}
                    onAddChild={handleCreateChild}
                    onMoveNode={updatePosition}
                    onResetLayout={resetPositions}
                  />
                )}
              </div>
            </>
          )}

          {/* Mobile floating Paste button */}
          <button
            type="button"
            onClick={handleOpenPaste}
            className="fixed bottom-5 right-4 z-30 inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-3 text-xs font-semibold text-white shadow-lg shadow-indigo-950/60 transition active:scale-95 md:hidden"
          >
            <ClipboardPaste className="h-4 w-4" />
            Вставити
          </button>
        </main>

        {/* Right detail panel (desktop drawer / mobile full-screen sheet) */}
        {selectedCard && (
          <CardDetailPanel
            card={selectedCard}
            allCards={cards}
            onClose={handleCloseDetail}
            onUpdate={updateCard}
            onAddChild={handleCreateChild}
            onDelete={handleDeleteCard}
            onSelectCard={handleSelectCard}
          />
        )}
      </div>

      {/* Paste modal */}
      <PasteModal
        open={pasteModalOpen}
        defaultParentId={pasteDefaultParentId}
        cards={cards}
        onClose={() => setPasteModalOpen(false)}
        onSave={async (payload) => {
          const created = await addCard(payload);
          setSelectedCardId(created.id);
          showToast('Карточку збережено');
        }}
      />

      {/* Toast notification */}
      {toast && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-emerald-500/30 bg-[#161b26]/95 px-4 py-2 text-xs font-medium text-emerald-300 shadow-xl backdrop-blur">
          {toast}
        </div>
      )}
    </div>
  );
}
