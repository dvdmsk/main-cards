import { memo, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  FolderPlus,
  Layers,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { computeCardStats, getChildrenMap } from '../lib/tree';
import type { CardItem, Workspace } from '../types/card';
import { ActionMenu } from './ActionMenu';

interface SidebarTreeProps {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  allCards: CardItem[];
  workspaceCards: CardItem[];
  selectedCardId: string | null;
  searchQuery: string;
  onSelectWorkspace: (workspaceId: string) => void;
  onAddWorkspace: (name: string) => void;
  onDeleteWorkspace: (workspaceId: string) => void;
  onRenameWorkspace: (workspaceId: string, name: string) => void;
  onSelectCard: (id: string) => void;
  onAddCard: (parentId: string | null) => void;
  onDeleteCard: (id: string) => void;
}

export const SidebarTree = memo(function SidebarTree({
  workspaces,
  activeWorkspaceId,
  allCards,
  workspaceCards,
  selectedCardId,
  searchQuery,
  onSelectWorkspace,
  onAddWorkspace,
  onDeleteWorkspace,
  onRenameWorkspace,
  onSelectCard,
  onAddCard,
  onDeleteCard,
}: SidebarTreeProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [addingWorkspace, setAddingWorkspace] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');

  const childrenMap = useMemo(
    () => getChildrenMap(workspaceCards),
    [workspaceCards],
  );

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

  const handleCreateWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newWorkspaceName.trim();
    if (!trimmed) return;
    onAddWorkspace(trimmed);
    setNewWorkspaceName('');
    setAddingWorkspace(false);
  };

  const filteredCards = useMemo(() => {
    if (!normalizedQuery) return null;
    return workspaceCards.filter(
      (c) =>
        c.title.toLowerCase().includes(normalizedQuery) ||
        c.contentMarkdown.toLowerCase().includes(normalizedQuery),
    );
  }, [workspaceCards, normalizedQuery]);

  const renderNode = (card: CardItem, depth: number) => {
    const children = childrenMap.get(card.id) ?? [];
    const hasChildren = children.length > 0;
    const isCollapsed = collapsed.has(card.id);
    const isSelected = selectedCardId === card.id;
    const stats = computeCardStats(card);

    return (
      <div key={card.id}>
        <ActionMenu
          label="Дії з карточкою"
          onSurfaceClick={() => onSelectCard(card.id)}
          actions={[
            { label: 'Редагувати', icon: <Pencil className="h-4 w-4" />, onSelect: () => onSelectCard(card.id) },
            { label: 'Додати дочірню', icon: <Plus className="h-4 w-4" />, onSelect: () => onAddCard(card.id) },
            { label: 'Видалити', icon: <Trash2 className="h-4 w-4" />, onSelect: () => onDeleteCard(card.id), danger: true },
          ]}
          className={`group flex items-center gap-1 rounded-lg px-1.5 py-1.5 text-xs transition-colors ${
            isSelected
              ? 'bg-indigo-500/15 text-indigo-100 ring-1 ring-indigo-500/30'
              : 'text-slate-300 hover:bg-[#161b26] hover:text-white'
          }`}
          style={{ paddingLeft: `${depth * 14 + 6}px` }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (hasChildren) toggleCollapse(card.id);
            }}
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded text-slate-500 transition-colors hover:text-slate-200 ${
              hasChildren ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            {isCollapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectCard(card.id);
            }}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
          >
            {hasChildren ? (
              <Folder className="h-3.5 w-3.5 shrink-0 text-indigo-400/90" />
            ) : (
              <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            )}
            <span className="truncate font-medium">{card.title}</span>
          </button>

          {stats.total > 0 && (
            <span
              className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                stats.completed === stats.total
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-[#1f2635] text-slate-400'
              }`}
            >
              {stats.completed}/{stats.total}
            </span>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddCard(card.id);
            }}
            title="Додати дочірню карточку"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300 transition-colors hover:bg-indigo-600 hover:text-white"
          >
            <Plus className="h-5 w-5" />
          </button>
        </ActionMenu>

        {!filteredCards && hasChildren && !isCollapsed && (
          <div>{children.map((child) => renderNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  const rootCards = childrenMap.get(null) ?? [];

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-[#262d3d] bg-[#0f131b]">
      {/* Workspaces / Canvases section */}
      <div className="border-b border-[#262d3d] px-2.5 py-2.5">
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Простори / Полотна
          </span>
          <button
            type="button"
            onClick={() => setAddingWorkspace((v) => !v)}
            title="Створити новий простір"
            className="flex h-5 w-5 items-center justify-center rounded text-slate-400 transition-colors hover:bg-[#1f2635] hover:text-indigo-300"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
        </div>

        {addingWorkspace && (
          <form onSubmit={handleCreateWorkspace} className="mb-2 flex gap-1">
            <input
              type="text"
              autoFocus
              value={newWorkspaceName}
              onChange={(e) => setNewWorkspaceName(e.target.value)}
              placeholder="Назва простору..."
              className="h-7 min-w-0 flex-1 rounded-md border border-indigo-500/50 bg-[#161b26] px-2 text-xs text-slate-100 placeholder-slate-500 outline-none"
            />
            <button
              type="submit"
              className="rounded-md bg-indigo-600 px-2 text-[11px] font-medium text-white hover:bg-indigo-500"
            >
              OK
            </button>
          </form>
        )}

        <div className="max-h-36 space-y-0.5 overflow-y-auto">
          {workspaces.map((ws) => {
            const isActive = ws.id === activeWorkspaceId;
            const count = countByWorkspace.get(ws.id) ?? 0;
            return (
              <ActionMenu
                key={ws.id}
                label="Дії з простором"
                actions={[
                  { label: 'Перейменувати', icon: <Pencil className="h-4 w-4" />, onSelect: () => {
                    onRenameWorkspace(ws.id, ws.name);
                  } },
                  { label: 'Видалити', icon: <Trash2 className="h-4 w-4" />, onSelect: () => onDeleteWorkspace(ws.id), danger: true },
                ]}
                className={`group flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  isActive
                    ? 'bg-indigo-600/20 font-medium text-indigo-100 ring-1 ring-indigo-500/40'
                    : 'text-slate-400 hover:bg-[#161b26] hover:text-slate-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectWorkspace(ws.id)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                >
                  <Layers
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isActive ? 'text-indigo-400' : 'text-slate-500'
                    }`}
                  />
                  <span className="truncate">{ws.name}</span>
                </button>
                <span className="shrink-0 text-[10px] text-slate-500">
                  {count}
                </span>
              </ActionMenu>
            );
          })}
        </div>
      </div>

      {/* Cards tree in active workspace */}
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
        {filteredCards ? (
          filteredCards.length > 0 ? (
            filteredCards.map((card) => renderNode(card, 0))
          ) : (
            <p className="px-2 py-4 text-center text-xs text-slate-500">
              Нічого не знайдено
            </p>
          )
        ) : rootCards.length > 0 ? (
          rootCards.map((card) => renderNode(card, 0))
        ) : (
          <p className="px-2 py-6 text-center text-xs text-slate-500">
            Полотно порожнє. Додай карточку або натисни Ctrl+V.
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
