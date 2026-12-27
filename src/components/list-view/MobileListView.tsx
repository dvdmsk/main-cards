import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Image as ImageIcon,
  Link2,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useTodoDrag } from '../../hooks/useTodoDrag';
import { TodoOrderHandle } from '../card-detail/TodoOrderHandle';
import { stripMarkdownPreview } from '../../lib/clipboard';
import { formatCreatedAt, noteCreatedAt, sortByCreated, type CreatedSort } from '../../lib/createdDates';
import { notesExport } from '../../lib/listExport';
import { COMMAND_SCHEMA_DOCS } from '../../lib/workspaceCommands';
import { computeCardStats, sortCardsByOrder } from '../../lib/tree';
import type { CardItem, TaskStats } from '../../types/card';
import { NoteVisualMark } from '../canvas/NoteVisual';
import { CreatedSortPicker } from '../ui/CreatedSortPicker';
import { ExportMenu } from '../ui/ExportMenu';
import { PaginationBar } from '../ui/PaginationBar';

const PAGE_SIZE = 25;

interface MobileListViewProps {
  cards: CardItem[];
  currentParentId: string | null;
  stats: TaskStats;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onNavigateParent: (parentId: string | null) => void;
  onOpenCard: (id: string) => void;
  onAddCard: (parentId: string | null) => void;
  onDeleteCard: (id: string) => void;
  onUpdateCard?: (id: string, patch: Partial<CardItem>) => void;
}

export function MobileListView({
  cards,
  searchQuery = '',
  onSearchChange,
  onOpenCard,
  onAddCard,
  onDeleteCard,
  onUpdateCard,
}: MobileListViewProps) {
  const [sort, setSort] = useState<CreatedSort>('newest');
  const [page, setPage] = useState(1);
  const [optimisticOrder, setOptimisticOrder] = useState<string[] | null>(null);
  const optimisticTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => {
    if (optimisticTimerRef.current) clearTimeout(optimisticTimerRef.current);
  }, []);
  const [localQuery, setLocalQuery] = useState(searchQuery);
  const activeQuery = onSearchChange ? searchQuery : localQuery;
  const setQuery = (value: string) => {
    if (onSearchChange) onSearchChange(value);
    else setLocalQuery(value);
  };
  const normalizedQuery = activeQuery.trim().toLowerCase();

  useEffect(() => {
    setPage(1);
  }, [normalizedQuery, sort]);

  const baseFilteredCards = useMemo(() => {
    const pinned = cards.filter((c) => c.pinned);
    const normal = cards.filter((c) => !c.pinned);
    const sortGroup = (group: CardItem[]) =>
      sort === 'list'
        ? [...group].sort(sortCardsByOrder)
        : sortByCreated([...group].sort(sortCardsByOrder), sort, noteCreatedAt);
    const sorted = [...sortGroup(pinned), ...sortGroup(normal)];
    if (!normalizedQuery) return sorted;
    return sorted.filter(
      (c) =>
        c.title.toLowerCase().includes(normalizedQuery) ||
        c.contentMarkdown.toLowerCase().includes(normalizedQuery),
    );
  }, [cards, sort, normalizedQuery]);

  const filteredCards = useMemo(() => {
    if (!optimisticOrder) return baseFilteredCards;
    const rank = new Map(optimisticOrder.map((id, idx) => [id, idx]));
    return [...baseFilteredCards].sort((a, b) => {
      const ra = rank.get(a.id);
      const rb = rank.get(b.id);
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return 0;
    });
  }, [baseFilteredCards, optimisticOrder]);

  const reorderCards = (sourceId: string, targetId: string) => {
    if (!onUpdateCard || sourceId === targetId) return;
    const fromIdx = filteredCards.findIndex((c) => c.id === sourceId);
    const toIdx = filteredCards.findIndex((c) => c.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const moved = filteredCards[fromIdx];
    const target = filteredCards[toIdx];
    const withoutMoved = filteredCards.filter((c) => c.id !== sourceId);
    const insertIdx = Math.min(toIdx, withoutMoved.length);
    const nextList = [...withoutMoved.slice(0, insertIdx), moved, ...withoutMoved.slice(insertIdx)];
    const targetPinned = Boolean(target.pinned);
    const pinChanged = Boolean(moved.pinned) !== targetPinned;

    setOptimisticOrder(nextList.map((c) => c.id));
    if (optimisticTimerRef.current) clearTimeout(optimisticTimerRef.current);
    optimisticTimerRef.current = setTimeout(() => setOptimisticOrder(null), 600);

    if (sort !== 'list') setSort('list');
    nextList.forEach((item, idx) => {
      const nextOrder = (idx + 1) * 1000;
      const patch: Partial<CardItem> = {};
      if (item.order !== nextOrder) patch.order = nextOrder;
      if (item.id === sourceId && pinChanged) patch.pinned = targetPinned;
      if (Object.keys(patch).length > 0) onUpdateCard(item.id, patch);
    });
  };

  const cardDrag = useTodoDrag(reorderCards);

  const totalPages = Math.max(1, Math.ceil(filteredCards.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleCards = filteredCards.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const changePage = (next: number) => {
    setPage(Math.max(1, Math.min(next, totalPages)));
    if (listRef.current) {
      if (typeof listRef.current.scrollTo === 'function') listRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      else listRef.current.scrollTop = 0;
    }
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {/* Fixed header & search */}
      <div className="shrink-0 px-3 pb-2 pt-3 md:px-6">
        <div className="mx-auto w-full max-w-3xl space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="text-base font-semibold text-white">
              Нотатки <span className="text-xs font-medium text-teal-300">({filteredCards.length})</span>
            </span>
            <div className="ml-auto flex items-center gap-1.5">
              <CreatedSortPicker value={sort} onChange={setSort} />
              <ExportMenu
                getTable={() => notesExport(filteredCards)}
                getAiMarkdown={() => {
                  const date = new Date().toISOString().slice(0, 10);
                  const filterLabel = normalizedQuery ? `пошук: «${activeQuery.trim()}»` : 'усі нотатки';
                  const payload = filteredCards.map((c) => ({
                    id: c.id,
                    title: c.title,
                    parentId: c.parentId,
                    order: c.order,
                    ...(c.pinned ? { pinned: true } : {}),
                    contentMarkdown: c.contentMarkdown,
                    links: c.links,
                    todosCount: c.todos.length,
                    completedTodosCount: c.todos.filter((t) => t.isCompleted).length,
                  }));
                  return {
                    filename: `mindcards-notes-ai-${date}.md`,
                    content: `${COMMAND_SCHEMA_DOCS}\n\n---\n\n## Вибірка нотаток (${filterLabel}, ${payload.length} шт.)\n\`\`\`json\n${JSON.stringify(payload, null, 2)}\n\`\`\`\n\n## Моє завдання:\n(опиши тут, що потрібно проаналізувати, оновити або видалити — поверни JSON-пакет команд \`mindcards-commands\`)\n`,
                  };
                }}
                disabled={!filteredCards.length}
              />
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={activeQuery}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Пошук нотаток за назвою або текстом..."
              aria-label="Пошук нотаток"
              className="h-9 w-full rounded-xl border border-[#39545a] bg-[#263940]/70 pl-9 pr-8 text-xs text-slate-100 placeholder-slate-400 outline-none transition focus:border-teal-400/60"
            />
            {activeQuery && (
              <button
                type="button"
                aria-label="Очистити пошук"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable list */}
      <div ref={listRef} className="scroll-fade-y min-h-0 flex-1 overflow-y-auto px-3 pb-10 pt-2 md:px-6">
        <div className="mx-auto w-full max-w-3xl">
          <div key={safePage} data-todo-list className="animate-tab-in space-y-2.5">
            {visibleCards.length > 0 ? (
              visibleCards.map((card) => {
                const cardStats = computeCardStats(card);
                const customColor = card.graphColor && /^#[0-9a-f]{6}$/i.test(card.graphColor) ? card.graphColor : undefined;
                const isDraggingThis = cardDrag.draggingId === card.id;
                return (
                  <div
                    key={card.id}
                    data-todo-id={card.id}
                    style={{
                      ...(customColor ? ({ '--note-color': customColor } as React.CSSProperties) : undefined),
                      ...(cardDrag.rowStyle(card.id) ?? {}),
                    }}
                    className={`note-surface relative rounded-2xl p-4 transition-colors ${isDraggingThis ? 'ring-2 ring-teal-400/70' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenCard(card.id)}
                      className={`block w-full min-w-0 text-left ${onUpdateCard ? 'sm:pl-8 sm:pr-28' : 'sm:pr-20'}`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <NoteVisualMark card={card} />
                          <h3 className="truncate text-base font-semibold text-slate-100">{card.title}</h3>
                        </div>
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
                    <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-1.5 sm:contents">
                      <div className="sm:absolute sm:left-2 sm:top-1/2 sm:-translate-y-1/2">
                        {onUpdateCard && (
                          <TodoOrderHandle onStart={cardDrag.start} onMove={cardDrag.move} onFinish={cardDrag.finish} />
                        )}
                      </div>
                      <div className="flex items-center gap-1 sm:absolute sm:right-2.5 sm:top-2.5">
                      {onUpdateCard && (
                        <button
                          type="button"
                          aria-label={card.pinned ? 'Відкріпити нотатку' : 'Закріпити вгорі'}
                          title={card.pinned ? 'Відкріпити нотатку' : 'Закріпити вгорі'}
                          onClick={() => onUpdateCard(card.id, { pinned: !card.pinned })}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${card.pinned ? 'bg-teal-500/20 text-teal-300 hover:bg-teal-500/30' : 'text-slate-400 hover:bg-white/10 hover:text-white'}`}
                        >
                          <Pin className={`h-3.5 w-3.5 ${card.pinned ? 'fill-current' : ''}`} />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Редагувати нотатку"
                        title="Редагувати нотатку"
                        onClick={() => onOpenCard(card.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Видалити нотатку"
                        title="Видалити нотатку"
                        onClick={() => onDeleteCard(card.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-xl border border-dashed border-[#39545a] bg-[#263940]/40 px-4 py-10 text-center text-xs text-slate-400">
                {normalizedQuery ? 'За цим запитом нотаток не знайдено.' : 'Нотаток поки немає.'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Fixed bottom bar: pagination + add button */}
      <div className="shrink-0 px-3 pb-3 pt-2 md:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-nowrap items-center justify-between gap-2">
          <PaginationBar page={safePage} totalPages={totalPages} onChange={changePage} />
          <button
            type="button"
            aria-label="Додати нотатку"
            title="Додати нотатку"
            onClick={() => onAddCard(null)}
            className="fab-solid ml-auto inline-flex h-10 w-10 shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold text-white transition active:scale-[0.97] sm:h-11 sm:w-auto sm:px-5"
          >
            <Plus className="h-5 w-5" />
            <span className="hidden sm:inline">Нотатка</span>
          </button>
        </div>
      </div>
    </div>
  );
}
