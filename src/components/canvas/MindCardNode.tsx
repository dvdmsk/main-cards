import { memo, useEffect, useMemo, useState } from 'react';
import { Handle, Position, useUpdateNodeInternals, type Node, type NodeProps } from '@xyflow/react';
import { CheckCircle2, Image as ImageIcon, Link2, ListTodo, Palette, Settings2, Trash2, FilePlus2 } from 'lucide-react';
import { formatShortTimestamp, stripMarkdownPreview } from '../../lib/clipboard';
import { computeCardStats } from '../../lib/tree';
import type { CardItem } from '../../types/card';
import { NoteVisualBanner } from './NoteVisual';
import { TaskProgressBar } from '../ui/TaskProgressBar';

export interface MindCardNodeData extends Record<string, unknown> {
  card: CardItem;
  isSelected: boolean;
  childCount: number;
  onAddChild: (parentId: string) => void;
  onAddTask?: (parentId: string) => void;
  onVisual?: (id: string) => void;
  onToggleTasks?: (id: string) => void;
  showTasks?: boolean;
  taskCount?: number;
  onSelectCard: (id: string) => void;
  onDeleteCard: (id: string) => void;
}

export type MindCardNode = Node<MindCardNodeData, 'mindCard'>;

export const MindCardNodeComponent = memo(function MindCardNodeComponent({
  data,
}: NodeProps<MindCardNode>) {
  const { card, isSelected, childCount, onAddChild, onVisual, onToggleTasks, showTasks, taskCount, onDeleteCard } = data;
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const settings = hovered || pinned;
  const updateInternals = useUpdateNodeInternals();
  useEffect(() => { updateInternals(card.id); }, [card.id, settings, card.graphVisual, updateInternals]);
  const stats = useMemo(() => computeCardStats(card), [card]);
  const preview = useMemo(() => stripMarkdownPreview(card.contentMarkdown, 84), [card.contentMarkdown]);
  const shortDate = useMemo(() => formatShortTimestamp(card.copiedAt), [card.copiedAt]);
  const fanButton = 'nodrag nopan absolute flex h-8 w-8 items-center justify-center rounded-full text-teal-300 transition-colors hover:bg-teal-700 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-300';
  return <div
    onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(true); }}
    onPointerLeave={event => { if (event.pointerType === 'mouse') setHovered(false); }}
    onKeyDown={event => { if (event.key === 'Escape') { setPinned(false); setHovered(false); } }}
    onContextMenu={event => { event.preventDefault(); event.stopPropagation(); setPinned(true); }}
    className="relative w-[248px]">
    <div className={'relative min-h-[156px] rounded-xl border bg-[#263940] text-left transition-colors ' +
      (settings ? '!rounded-r-none border-r-0 ' : '') +
      (isSelected ? 'border-teal-400 shadow-[0_0_0_1px_rgba(45,212,191,0.4)]' : 'border-[#39545a]')}>
      <Handle type="target" position={Position.Top} title="Точка підключення"
        className="!h-3 !w-6 !rounded-full !border-[#18272e] !bg-teal-500" />
      <NoteVisualBanner card={card} />
      <div className="p-3">
        <h3 className="line-clamp-1 text-sm font-semibold text-slate-100">{card.title}</h3>
        <p className="mb-2 mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{preview}</p>
        {stats.total > 0 && <div className="mb-2 flex items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-teal-300">
            <CheckCircle2 className="h-3 w-3" />{stats.completed}/{stats.total}
          </span>
          <TaskProgressBar percent={stats.percent} className="h-1 flex-1" />
        </div>}
        <div className="flex items-center gap-2 text-[10px] text-slate-500">
          <span>{shortDate}</span>
          {onToggleTasks && Boolean(taskCount) && <button type="button" aria-label={showTasks ? 'Сховати задачі нотатки' : 'Показати задачі нотатки'}
            aria-pressed={Boolean(showTasks)} onClick={event => { event.stopPropagation(); onToggleTasks(card.id); }}
            className={'nodrag nopan inline-flex items-center gap-1 rounded px-1.5 py-1 ' + (showTasks ? 'bg-teal-700/40 text-teal-300' : 'hover:bg-[#39545a] text-slate-400')}>
            <ListTodo className="h-3.5 w-3.5" />{taskCount}
          </button>}
          {card.links.length > 0 && <span className="inline-flex items-center gap-0.5"><Link2 className="h-3 w-3" />{card.links.length}</span>}
          {card.images.length > 0 && <span className="inline-flex items-center gap-0.5"><ImageIcon className="h-3 w-3" />{card.images.length}</span>}
          {childCount > 0 && <span>+{childCount}</span>}
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} isConnectable={false}
        className="!h-2 !w-2 !border-[#18272e] !bg-teal-500" />
    </div>
    {!settings && <button type="button" aria-label="Налаштування нотатки" aria-expanded={false}
      onClick={event => { event.stopPropagation(); setPinned(true); }}
      className="nodrag nopan absolute -right-5 top-1/2 flex h-10 w-5 -translate-y-1/2 items-center justify-center rounded-r-full border border-l-0 border-[#39545a] bg-[#263940] text-teal-300">
      <Settings2 className="h-3.5 w-3.5" />
    </button>}
    {settings && <div className="nodrag nopan absolute inset-y-0 left-full z-10 w-[84px] rounded-r-[100%] border border-l-0 border-[#39545a] bg-[#263940]"
      style={{ borderTopRightRadius: '100% 50%', borderBottomRightRadius: '100% 50%' }}>
      {onVisual && <button type="button" title="Позначка" aria-label="Позначка" className={fanButton} style={{ top: '5%', left: 12 }}
        onClick={event => { event.stopPropagation(); onVisual(card.id); }}><Palette className="h-4 w-4" /></button>}
      <Handle type="source" id="connect" position={Position.Right} title="Перетягни для зв’язку"
        style={{ top: '28%', left: 42, right: 'auto', transform: 'none' }}
        className="nodrag nopan !flex !h-8 !w-8 !items-center !justify-center !rounded-full !border-0 !bg-transparent !text-teal-300 hover:!bg-teal-700 hover:!text-white">
        <Link2 className="pointer-events-none h-4 w-4" />
      </Handle>
      <button type="button" title="Додати дочірню нотатку" aria-label="Додати дочірню нотатку" className={fanButton}
        style={{ top: '52%', left: 38 }} onClick={event => { event.stopPropagation(); onAddChild(card.id); }}>
        <FilePlus2 className="h-4 w-4" />
      </button>
      <button type="button" title="Видалити нотатку" aria-label="Видалити нотатку" className={fanButton + ' !text-rose-300 hover:!bg-rose-700'}
        style={{ top: '76%', left: 12 }} onClick={event => { event.stopPropagation(); onDeleteCard(card.id); }}>
        <Trash2 className="h-4 w-4" />
      </button>
      {pinned && <button type="button" aria-label="Закрити налаштування" title="Закрити"
        onClick={event => { event.stopPropagation(); setPinned(false); setHovered(false); }}
        className="absolute -bottom-3 left-0 h-5 w-5 rounded-full bg-[#30464b] text-xs text-slate-300">×</button>}
    </div>}
    <Handle type="source" position={Position.Bottom} isConnectable={false}
      className="!h-2 !w-2 !border-[#18272e] !bg-teal-500" />
  </div>;
});
