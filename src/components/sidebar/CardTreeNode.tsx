import { FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { computeCardStats } from '../../lib/tree';
import type { CardItem } from '../../types/card';
import { ActionMenu } from '../ui/ActionMenu';

interface CardTreeNodeProps {
  card: CardItem;
  selectedCardId: string | null;
  onSelectCard: (id: string) => void;
  onAddCard: (parentId: string | null) => void;
  onDeleteCard: (id: string) => void;
}

export function CardTreeNode({
  card,
  selectedCardId,
  onSelectCard,
  onAddCard,
  onDeleteCard,
}: CardTreeNodeProps) {
  const isSelected = selectedCardId === card.id;
  const stats = computeCardStats(card);

  return (
    <ActionMenu
      label="Дії з нотаткою"
      onSurfaceClick={() => onSelectCard(card.id)}
      actions={[
        { label: 'Редагувати', icon: <Pencil className="h-4 w-4" />, onSelect: () => onSelectCard(card.id) },
        { label: 'Додати дочірню', icon: <Plus className="h-4 w-4" />, onSelect: () => onAddCard(card.id) },
        { label: 'Видалити', icon: <Trash2 className="h-4 w-4" />, onSelect: () => onDeleteCard(card.id), danger: true },
      ]}
      className={`group flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition-colors ${
        isSelected
          ? 'bg-indigo-500/15 text-indigo-100 ring-1 ring-indigo-500/30'
          : 'text-slate-300 hover:bg-[#263940] hover:text-white'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelectCard(card.id)}
        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
      >
        <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        <span className="truncate font-medium">{card.title}</span>
      </button>

      {stats.total > 0 && (
        <span
          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
            stats.completed === stats.total
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'bg-[#304650] text-slate-400'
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
        title="Додати дочірню нотатку"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300 transition-colors hover:bg-indigo-600 hover:text-white"
      >
        <Plus className="h-5 w-5" />
      </button>
    </ActionMenu>
  );
}
