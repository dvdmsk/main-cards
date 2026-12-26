import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Image as ImageIcon,
  Link2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { stripMarkdownPreview } from '../../lib/clipboard';
import { formatCreatedAt, noteCreatedAt, sortByCreated, type CreatedSort } from '../../lib/createdDates';
import { notesExport } from '../../lib/listExport';
import { computeCardStats, sortCardsByOrder } from '../../lib/tree';
import type { CardItem, TaskStats } from '../../types/card';
import { ActionMenu } from '../ui/ActionMenu';
import { CreatedSortPicker } from '../ui/CreatedSortPicker';
import { ExportMenu } from '../ui/ExportMenu';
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
  stats,
  onOpenCard,
  onAddCard,
  onDeleteCard,
}: MobileListViewProps) {
  const [sort, setSort] = useState<CreatedSort>('newest');

  const visibleCards = useMemo(
    () => sortByCreated([...cards].sort(sortCardsByOrder), sort, noteCreatedAt),
    [cards, sort],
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
            <span className="stats-percent font-semibold text-emerald-400">{stats.percent}%</span>
          </div>
          <TaskProgressBar percent={stats.percent} />
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span className="font-semibold text-teal-300">
            Усі нотатки ({visibleCards.length})
          </span>
          <div className="ml-auto flex items-center gap-1">
            <CreatedSortPicker value={sort} onChange={setSort} />
            <ExportMenu getTable={() => notesExport(visibleCards)} disabled={!visibleCards.length} />
          </div>
        </div>

        <div className="animate-tab-in space-y-2.5">
          {visibleCards.length > 0 ? (
            visibleCards.map((card) => {
              const cardStats = computeCardStats(card);
              const customColor = card.graphColor && /^#[0-9a-f]{6}$/i.test(card.graphColor) ? card.graphColor : undefined;
              return (
                <ActionMenu
                  key={card.id}
                  label="Дії з нотаткою"
                  style={customColor ? ({ '--note-color': customColor } as React.CSSProperties) : undefined}
                  onSurfaceClick={() => onOpenCard(card.id)}
                  actions={[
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
                    </div>
                  </button>
                </ActionMenu>
              );
            })
          ) : (
            <div className="rounded-xl border border-dashed border-[#39545a] bg-[#263940]/40 px-4 py-10 text-center text-xs text-slate-500">
              Нотаток поки немає.
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onAddCard(null)}
          className="accent-button mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white"
        >
          <Plus className="h-5 w-5" />
          Додати нотатку
        </button>
      </div>
    </div>
  );
}
