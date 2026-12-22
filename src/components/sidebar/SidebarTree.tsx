import { memo, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { getChildrenMap } from '../../lib/tree';
import type { CardItem, Workspace } from '../../types/card';
import { CardTreeNode } from './CardTreeNode';
import { WorkspaceListSection } from './WorkspaceListSection';

interface SidebarTreeProps {
  workspaces: Workspace[];
  currentUserId: string | null;
  onLeaveWorkspace: (id: string) => void;
  activeWorkspaceId: string;
  allCards: CardItem[];
  workspaceCards: CardItem[];
  selectedCardId: string | null;
  searchQuery: string;
  onSelectWorkspace: (workspaceId: string) => void;
  onAddWorkspace: (name: string) => void;
  onDeleteWorkspace: (workspaceId: string) => void;
  onRenameWorkspace: (workspaceId: string, name: string) => void;
  onManageMembers: (workspaceId: string) => void;
  onSelectCard: (id: string) => void;
  onAddCard: (parentId: string | null) => void;
  onDeleteCard: (id: string) => void;
}

export const SidebarTree = memo(function SidebarTree({
  workspaces,
  currentUserId,
  onLeaveWorkspace,
  activeWorkspaceId,
  allCards,
  workspaceCards,
  selectedCardId,
  searchQuery,
  onSelectWorkspace,
  onAddWorkspace,
  onDeleteWorkspace,
  onRenameWorkspace,
  onManageMembers,
  onSelectCard,
  onAddCard,
  onDeleteCard,
}: SidebarTreeProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

  const childrenMap = useMemo(() => getChildrenMap(workspaceCards), [workspaceCards]);

  const countByWorkspace = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of allCards) {
      map.set(c.workspaceId, (map.get(c.workspaceId) ?? 0) + 1);
    }
    return map;
  }, [allCards]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredCards = useMemo(() => {
    if (!normalizedQuery) return null;
    return workspaceCards.filter(
      (c) =>
        c.title.toLowerCase().includes(normalizedQuery) ||
        c.contentMarkdown.toLowerCase().includes(normalizedQuery),
    );
  }, [workspaceCards, normalizedQuery]);

  const rootCards = childrenMap.get(null) ?? [];
  const displayedCards = filteredCards ?? rootCards;

  return (
    <aside className="animate-slide-right-in flex h-full w-64 shrink-0 flex-col border-r border-[#262d3d] bg-[#0f131b]">
      <WorkspaceListSection
        workspaces={workspaces}
        currentUserId={currentUserId}
        onLeaveWorkspace={onLeaveWorkspace}
        activeWorkspaceId={activeWorkspaceId}
        countByWorkspace={countByWorkspace}
        onSelectWorkspace={onSelectWorkspace}
        onAddWorkspace={onAddWorkspace}
        onRenameWorkspace={onRenameWorkspace}
        onDeleteWorkspace={onDeleteWorkspace}
        onManageMembers={onManageMembers}
      />

      <div className="flex items-center justify-between px-3 py-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Сторінки полотна
        </span>
        <div className="flex items-center gap-2">
          <span className="rounded bg-[#161b26] px-1.5 py-0.5 text-[10px] text-slate-400">
            {workspaceCards.length}
          </span>
          <button
            type="button"
            onClick={() => onAddCard(null)}
            title="Додати карточку на полотно"
            aria-label="Додати карточку на полотно"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white transition-colors hover:bg-indigo-500"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
        {displayedCards.length > 0 ? (
          displayedCards.map((card) => (
            <CardTreeNode
              key={card.id}
              card={card}
              depth={0}
              childrenMap={childrenMap}
              collapsed={collapsed}
              selectedCardId={selectedCardId}
              hideChildren={Boolean(filteredCards)}
              onToggleCollapse={toggleCollapse}
              onSelectCard={onSelectCard}
              onAddCard={onAddCard}
              onDeleteCard={onDeleteCard}
            />
          ))
        ) : (
          <p className="px-2 py-6 text-center text-xs text-slate-500">
            {filteredCards
              ? 'Нічого не знайдено'
              : 'Полотно порожнє. Додай карточку або натисни Ctrl+V.'}
          </p>
        )}
      </div>

      <div className="border-t border-[#262d3d] p-2.5">
        <button
          type="button"
          onClick={() => onAddCard(null)}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#262d3d] bg-[#161b26] px-3 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-indigo-500/50 hover:bg-[#1c2331] hover:text-white"
        >
          <Plus className="h-5 w-5 text-indigo-400" />
          Нова карточка
        </button>
      </div>
    </aside>
  );
});
