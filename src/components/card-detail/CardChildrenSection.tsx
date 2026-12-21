import { CheckCircle2, Image as ImageIcon, Link2, Plus } from 'lucide-react';
import { formatShortTimestamp, stripMarkdownPreview } from '../../lib/clipboard';
import { computeCardStats, countDirectChildren } from '../../lib/tree';
import type { CardItem } from '../../types/card';

interface CardChildrenSectionProps {
  parentId: string;
  childCards: CardItem[];
  workspaceCards: CardItem[];
  onSelectCard: (id: string) => void;
  onAddChild: (parentId: string) => void;
}

export function CardChildrenSection({
  parentId,
  childCards,
  workspaceCards,
  onSelectCard,
  onAddChild,
}: CardChildrenSectionProps) {
  return (
    <section className="border-t border-[#262d3d] pt-6">
      <div className="mb-3 flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Пов&apos;язані сторінки ({childCards.length})
        </h4>
        <button
          type="button"
          onClick={() => onAddChild(parentId)}
          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-indigo-500"
        >
          <Plus className="h-3.5 w-3.5" />
          Додати підсторінку
        </button>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-3">
        {childCards.map((child) => {
          const cStats = computeCardStats(child);
          const subCount = countDirectChildren(workspaceCards, child.id);
          return (
            <button
              key={child.id}
              type="button"
              onClick={() => onSelectCard(child.id)}
              className="flex w-64 shrink-0 flex-col justify-between rounded-xl border border-[#262d3d] bg-[#161b26] p-3.5 text-left transition-colors hover:border-indigo-500/60 hover:bg-[#1a2030]"
            >
              <div>
                <div className="mb-1.5 flex items-start justify-between gap-2">
                  <h5 className="line-clamp-1 text-sm font-semibold text-slate-100">
                    {child.title}
                  </h5>
                  {cStats.total > 0 && (
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                        cStats.completed === cStats.total
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-indigo-500/15 text-indigo-300'
                      }`}
                    >
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      {cStats.completed}/{cStats.total}
                    </span>
                  )}
                </div>
                <p className="mb-3 line-clamp-2 text-xs leading-relaxed text-slate-400">
                  {stripMarkdownPreview(child.contentMarkdown, 88)}
                </p>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{formatShortTimestamp(child.copiedAt)}</span>
                <div className="flex items-center gap-2">
                  {child.links.length > 0 && (
                    <span className="inline-flex items-center gap-0.5">
                      <Link2 className="h-3 w-3" />
                      {child.links.length}
                    </span>
                  )}
                  {child.images.length > 0 && (
                    <span className="inline-flex items-center gap-0.5">
                      <ImageIcon className="h-3 w-3" />
                      {child.images.length}
                    </span>
                  )}
                  {subCount > 0 && (
                    <span className="rounded bg-[#1f2635] px-1.5 py-0.5 text-[10px] text-indigo-300">
                      +{subCount}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onAddChild(parentId)}
          className="flex min-h-[120px] w-52 shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#262d3d] bg-[#121620]/60 p-4 text-xs font-medium text-slate-400 transition-colors hover:border-indigo-500/60 hover:bg-[#161b26] hover:text-indigo-300"
        >
          <Plus className="h-5 w-5 text-indigo-400" />
          Нова пов&apos;язана сторінка
        </button>
      </div>
    </section>
  );
}
