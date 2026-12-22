import { ChevronDown, ChevronRight, FileText, Folder, Pencil, Plus, Trash2 } from 'lucide-react';
import { computeCardStats } from '../../lib/tree';
import type { CardItem } from '../../types/card';
import { ActionMenu } from '../ui/ActionMenu';

interface CardTreeNodeProps {
  card: CardItem;
  depth: number;
  childrenMap: Map<string | null, CardItem[]>;
  collapsed: Set<string>;
  selectedCardId: string | null;
  hideChildren: boolean;
  onToggleCollapse: (id: string) => void;
  onSelectCard: (id: string) => void;
  onAddCard: (parentId: string | null) => void;
  onDeleteCard: (id: string) => void;
}

export function CardTreeNode({
  card,
  depth,
  childrenMap,
  collapsed,
  selectedCardId,
  hideChildren,
  onToggleCollapse,
  onSelectCard,
  onAddCard,
  onDeleteCard,
}: CardTreeNodeProps) {
  const children = childrenMap.get(card.id) ?? [];
  const hasChildren = children.length > 0;
  const isCollapsed = collapsed.has(card.id);
  const isSelected = selectedCardId === card.id;
  const stats = computeCardStats(card);

  return (
    <div>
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
            if (hasChildren) onToggleCollapse(card.id);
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
          onClick={() => onSelectCard(card.id)}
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

      {!hideChildren && hasChildren && !isCollapsed && (
        <div className="animate-tab-in">
          {children.map((child) => (
            <CardTreeNode
              key={child.id}
              card={child}
              depth={depth + 1}
              childrenMap={childrenMap}
              collapsed={collapsed}
              selectedCardId={selectedCardId}
              hideChildren={hideChildren}
              onToggleCollapse={onToggleCollapse}
              onSelectCard={onSelectCard}
              onAddCard={onAddCard}
              onDeleteCard={onDeleteCard}
            />
          ))}
        </div>
      )}
    </div>
  );
}
