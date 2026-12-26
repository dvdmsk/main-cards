import { useMemo, useState } from 'react';
import { ExportMenu } from '../ui/ExportMenu';
import { notesExport } from '../../lib/listExport';
import { CreatedSortPicker } from '../ui/CreatedSortPicker';
import { formatCreatedAt, noteCreatedAt, sortByCreated, type CreatedSort } from '../../lib/createdDates';
import {
  CheckCircle2,
  ChevronRight,
  FolderTree,
  Image as ImageIcon,
  Link2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { stripMarkdownPreview } from '../../lib/clipboard';
import {
  computeCardStats,
  countDirectChildren,
  getAncestorsPath,
  sortCardsByOrder,
} from '../../lib/tree';
import type { CardItem, TaskStats } from '../../types/card';
import { ActionMenu } from '../ui/ActionMenu';
import { TaskProgressBar } from '../ui/TaskProgressBar';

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
  const [sort, setSort] = useState<CreatedSort>('newest');
  const breadcrumbs = useMemo(
    () => getAncestorsPath(cards, currentParentId),
    [cards, currentParentId],
  );

  const visibleCards = useMemo(
    () => sortByCreated(cards
        .filter((c) => (c.parentId ?? null) === (currentParentId ?? null))
        .sort(sortCardsByOrder), sort, noteCreatedAt),
    [cards, currentParentId, sort],
  );

  return (
    <div className="h-full overflow-y-auto px-3 pb-24 pt-4 md:px-6">
      <div className="mx-auto w-full max-w-3xl">
      <div className="note-surface mb-4 rounded-xl p-4">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium text-slate-300">
            Задачі:{' '}
            <span className="font-semibold text-white">
              {stats.completed}/{stats.total}
            </span>
          </span>
          <span className="font-semibold text-emerald-400">{stats.percent}%</span>
        </div>
        <TaskProgressBar percent={stats.percent} />
      </div>

      <nav className="mb-3 flex flex-wrap items-center gap-1 text-xs text-slate-400">
        <button
          type="button"
          onClick={() => onNavigateParent(null)}
          className={`rounded px-1.5 py-0.5 transition ${
            currentParentId === null
              ? 'font-semibold text-indigo-300'
              : 'hover:bg-[#263940] hover:text-slate-200'
          }`}
        >
          Головна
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
                  : 'hover:bg-[#263940] hover:text-slate-200'
              }`}
            >
              {crumb.title}
            </button>
          </div>
        ))}
        <div className="ml-auto flex items-center gap-1"><CreatedSortPicker value={sort} onChange={setSort} />
          <ExportMenu getTable={() => notesExport(visibleCards)} disabled={!visibleCards.length} /></div>
      </nav>
      <div key={currentParentId ?? 'root'} className="animate-tab-in space-y-2.5">
        {visibleCards.length > 0 ? (
          visibleCards.map((card) => {
            const cardStats = computeCardStats(card);
            const childCount = countDirectChildren(cards, card.id);
            return (
              <ActionMenu
                key={card.id}
                label="Дії з нотаткою"
                onSurfaceClick={() => onOpenCard(card.id)}
                actions={[
                  ...(childCount > 0 ? [{ label: 'Дочірні нотатки', icon: <FolderTree className="h-4 w-4" />, onSelect: () => onNavigateParent(card.id) }] : []),
                  { label: 'Редагувати', icon: <Pencil className="h-4 w-4" />, onSelect: () => onOpenCard(card.id) },
                  { label: 'Додати дочірню', icon: <Plus className="h-4 w-4" />, onSelect: () => onAddCard(card.id) },
                  { label: 'Видалити', icon: <Trash2 className="h-4 w-4" />, onSelect: () => onDeleteCard(card.id), danger: true },
                ]}
                className="note-surface relative rounded-2xl p-4 transition-colors"
                buttonClassName="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-[#39545a] hover:text-white"
              >
                <button
                  type="button"
                  onClick={() => onOpenCard(card.id)}
                  className="block w-full min-w-0 pr-9 text-left"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <h3 className="truncate text-base font-semibold text-slate-100">{card.title}</h3>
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

                  <p className="mb-2 line-clamp-2 text-sm leading-relaxed text-slate-400">
                    {stripMarkdownPreview(card.contentMarkdown, 90)}
                  </p>

                  <div className="flex items-center gap-3 text-[11px] text-slate-500">
                    <span>{formatCreatedAt(noteCreatedAt(card))}</span>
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
                      <span className="text-indigo-400">{childCount} піднотаток</span>
                    )}
                  </div>
                </button>


              </ActionMenu>
            );
          })
        ) : (
          <div className="rounded-xl border border-dashed border-[#39545a] bg-[#263940]/40 px-4 py-10 text-center text-xs text-slate-500">
            На цьому рівні поки немає нотаток.
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => onAddCard(currentParentId)}
        className="accent-button mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white"
      >
        <Plus className="h-5 w-5" />
        Додати нотатку сюди
      </button>
      </div>
    </div>
  );
}
