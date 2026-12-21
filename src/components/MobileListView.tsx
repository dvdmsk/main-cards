import { useMemo } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Image as ImageIcon,
  Link2,
  Pencil,
  Trash2,
  Plus,
} from 'lucide-react';
import { formatShortTimestamp, stripMarkdownPreview } from '../lib/clipboard';
import {
  computeCardStats,
  countDirectChildren,
  getAncestorsPath,
} from '../lib/tree';
import type { CardItem, TaskStats } from '../types/card';
import { ActionMenu } from './ActionMenu';

interface MobileListViewProps {
  cards: CardItem[];
  currentParentId: string | null;
  stats: TaskStats;
  onNavigateParent: (parentId: string | null) => void;
  onOpenCard: (id: string) => void;
  onAddCard: (parentId: string | null) => void;
  onDeleteCard: (id: string) => void;
}

export function MobileListView({
  cards,
  currentParentId,
  stats,
  onNavigateParent,
  onOpenCard,
  onAddCard,
  onDeleteCard,
}: MobileListViewProps) {
  const breadcrumbs = useMemo(
    () => getAncestorsPath(cards, currentParentId),
    [cards, currentParentId],
  );

  const visibleCards = useMemo(
    () =>
      cards
        .filter((c) => (c.parentId ?? null) === (currentParentId ?? null))
        .sort((a, b) => a.order - b.order || a.copiedAt.localeCompare(b.copiedAt)),
    [cards, currentParentId],
  );

  return (
    <div className="flex h-full flex-col overflow-y-auto px-3 pb-24 pt-2">
      {/* Compact stats card */}
      <div className="mb-3 rounded-xl border border-[#262d3d] bg-[#161b26] p-3">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium text-slate-300">
            Задачі:{' '}
            <span className="font-semibold text-white">
              {stats.completed}/{stats.total}
            </span>
          </span>
          <span className="font-semibold text-emerald-400">{stats.percent}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#262d3d]">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${stats.percent}%` }}
          />
        </div>
      </div>

      {/* Breadcrumbs */}
      <nav className="mb-3 flex flex-wrap items-center gap-1 text-xs text-slate-400">
        <button
          type="button"
          onClick={() => onNavigateParent(null)}
          className={`rounded px-1.5 py-0.5 transition ${
            currentParentId === null
              ? 'font-semibold text-indigo-300'
              : 'hover:bg-[#161b26] hover:text-slate-200'
          }`}
        >
          Корінь
        </button>
        {breadcrumbs.map((crumb, idx) => (
          <div key={crumb.id} className="flex items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5 text-slate-600" />
            <button
              type="button"
              onClick={() => onNavigateParent(crumb.id)}
              className={`max-w-[140px] truncate rounded px-1.5 py-0.5 transition ${
                idx === breadcrumbs.length - 1
                  ? 'font-semibold text-indigo-300'
                  : 'hover:bg-[#161b26] hover:text-slate-200'
              }`}
            >
              {crumb.title}
            </button>
          </div>
        ))}
      </nav>

      {/* Card list */}
      <div className="space-y-2.5">
        {visibleCards.length > 0 ? (
          visibleCards.map((card) => {
            const cardStats = computeCardStats(card);
            const childCount = countDirectChildren(cards, card.id);
            return (
              <ActionMenu
                key={card.id}
                label="Дії з карточкою"
                onSurfaceClick={() => onOpenCard(card.id)}
                actions={[
                  { label: 'Редагувати', icon: <Pencil className="h-4 w-4" />, onSelect: () => onOpenCard(card.id) },
                  { label: 'Додати дочірню', icon: <Plus className="h-4 w-4" />, onSelect: () => onAddCard(card.id) },
                  { label: 'Видалити', icon: <Trash2 className="h-4 w-4" />, onSelect: () => onDeleteCard(card.id), danger: true },
                ]}
                className="flex items-stretch gap-2 rounded-xl border border-[#262d3d] bg-[#161b26] p-3 transition active:scale-[0.99]"
              >
                <button
                  type="button"
                  onClick={() => onOpenCard(card.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <h3 className="truncate text-sm font-semibold text-slate-100">
                      {card.title}
                    </h3>
                    {cardStats.total > 0 && (
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          cardStats.completed === cardStats.total
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-indigo-500/15 text-indigo-300'
                        }`}
                      >
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        {cardStats.completed}/{cardStats.total}
                      </span>
                    )}
                  </div>

                  <p className="mb-2 line-clamp-2 text-xs text-slate-400">
                    {stripMarkdownPreview(card.contentMarkdown, 90)}
                  </p>

                  <div className="flex items-center gap-3 text-[11px] text-slate-500">
                    <span>{formatShortTimestamp(card.copiedAt)}</span>
                    {card.links.length > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <Link2 className="h-3 w-3" />
                        {card.links.length}
                      </span>
                    )}
                    {card.images.length > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <ImageIcon className="h-3 w-3" />
                        {card.images.length}
                      </span>
                    )}
                    {childCount > 0 && (
                      <span className="text-indigo-400">{childCount} підкарт.</span>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateParent(card.id)}
                  title="Відкрити дочірні карточки"
                  className="flex w-9 shrink-0 items-center justify-center rounded-lg border border-[#262d3d] bg-[#0f131b] text-slate-400 transition hover:border-indigo-500/50 hover:text-indigo-300"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </ActionMenu>
            );
          })
        ) : (
          <div className="rounded-xl border border-dashed border-[#262d3d] bg-[#161b26]/40 px-4 py-10 text-center text-xs text-slate-500">
            На цьому рівні поки немає карточок.
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => onAddCard(currentParentId)}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500"
      >
        <Plus className="h-5 w-5" />
        Додати карточку сюди
      </button>
    </div>
  );
}
