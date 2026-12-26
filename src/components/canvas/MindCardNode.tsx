import { memo, useEffect, useMemo, useState } from 'react';
import { Handle, Position, useConnection, useUpdateNodeInternals, type Node, type NodeProps } from '@xyflow/react';
import { CheckCircle2, Image as ImageIcon, Link2, ListTodo, Palette, Settings2, AlignHorizontalSpaceAround, FilePlus2 } from 'lucide-react';
import { formatShortTimestamp, stripMarkdownPreview } from '../../lib/clipboard';
import { computeCardStats } from '../../lib/tree';
import type { CardItem } from '../../types/card';
import { NoteVisualBanner } from './NoteVisual';
import { HoveredEdgeContext } from '../../contexts/HoveredEdgeContext';
import { useContext } from 'react';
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
  onAlignBranch?: (id: string) => void;
}

export type MindCardNode = Node<MindCardNodeData, 'mindCard'>;

export const MindCardNodeComponent = memo(function MindCardNodeComponent({
  data,
}: NodeProps<MindCardNode>) {
  const { card, isSelected, childCount, onAddChild, onVisual, onToggleTasks, showTasks, taskCount, onAlignBranch } = data;
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const connecting = useConnection(state => state.inProgress && state.fromNode?.id === card.id);
  const settings = hovered || pinned || connecting;
  const hoveredEdge = useContext(HoveredEdgeContext);
  const related = hoveredEdge?.nodes.has(card.id) ?? false;
  const hasCustomColor = Boolean(card.graphColor && /^#[0-9a-f]{6}$/i.test(card.graphColor));
  const color = hasCustomColor ? card.graphColor! : undefined;
  const updateInternals = useUpdateNodeInternals();
  useEffect(() => { updateInternals(card.id); }, [card.id, card.graphVisual, updateInternals]);
  const stats = useMemo(() => computeCardStats(card), [card]);
  const preview = useMemo(() => stripMarkdownPreview(card.contentMarkdown, 84), [card.contentMarkdown]);
  const shortDate = useMemo(() => formatShortTimestamp(card.copiedAt), [card.copiedAt]);
  const hasTaskToggle = Boolean(onToggleTasks && taskCount);
  const fanButton = 'nodrag nopan absolute flex h-8 w-8 items-center justify-center graph-note-action rounded-full transition-colors';
  return <div
    onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(true); }}
    onPointerLeave={event => { if (event.pointerType === 'mouse') setHovered(false); }}
    onFocusCapture={event => { if (event.target.matches(":focus-visible")) setHovered(true); }}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setHovered(false); }}
    onKeyDown={event => { if (event.key === 'Escape') { setPinned(false); setHovered(false); } }}
    onContextMenu={event => {
      event.preventDefault();
      event.stopPropagation();
      if (!window.matchMedia('(pointer: coarse)').matches) setPinned(true);
    }}
    className="relative w-[248px]"
    style={color ? ({ '--note-color': color } as React.CSSProperties) : undefined}>
    <div className={'graph-note-surface relative min-h-[156px] rounded-xl border text-left ' +
      (isSelected || related ? 'graph-note-active' : '')}>
      <span aria-hidden="true" className="graph-card-shimmer pointer-events-none absolute inset-0 overflow-hidden rounded-xl" />
      <Handle type="target" position={Position.Top} title="Точка підключення"
        className="graph-note-handle !h-3 !w-6 !rounded-full" />
      <NoteVisualBanner card={card} />
      <div className="p-3">
        <h3 className="line-clamp-1 text-sm font-semibold text-slate-100">{card.title}</h3>
        <p className="mb-2 mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{preview}</p>
        {stats.total > 0 && <div className="mb-2 flex items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full graph-note-badge px-1.5 py-0.5 text-[10px] font-semibold">
            <CheckCircle2 className="h-3 w-3" />{stats.completed}/{stats.total}
          </span>
          <TaskProgressBar percent={stats.percent} className="h-1 flex-1" />
        </div>}
        <div className="flex items-center gap-2 text-[10px] text-slate-500">
          <span>{shortDate}</span>
          {hasTaskToggle && <span className="inline-flex items-center gap-1"><ListTodo className="h-3.5 w-3.5" />{taskCount}</span>}
          {card.links.length > 0 && <span className="inline-flex items-center gap-0.5"><Link2 className="h-3 w-3" />{card.links.length}</span>}
          {card.images.length > 0 && <span className="inline-flex items-center gap-0.5"><ImageIcon className="h-3 w-3" />{card.images.length}</span>}
          {childCount > 0 && <span>+{childCount}</span>}
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} isConnectable={false}
        className="graph-note-handle !h-2 !w-2" />
    </div>
    <div aria-hidden={!settings} className={"graph-note-fan nodrag nopan " + (settings ? "" : "invisible pointer-events-none")}
      >
      {onVisual && <button type="button" title="Вигляд нотатки" aria-label="Вигляд нотатки" className={fanButton} style={{ top: hasTaskToggle ? 1 : 4, left: 6 }}
        onClick={event => { event.stopPropagation(); onVisual(card.id); }}><Palette className="h-4 w-4" /></button>}
      <Handle type="source" id="connect" position={Position.Right} title="Перетягни для зв’язку"
        style={{ top: 50, left: 36, right: 'auto', transform: 'none' }}
        className="graph-note-action nodrag nopan !flex !h-7 !w-7 !items-center !justify-center !rounded-full !border-0">
        <Link2 className="pointer-events-none h-4 w-4" />
      </Handle>
      {onToggleTasks && hasTaskToggle && <button type="button" title={showTasks ? 'Сховати вкладені задачі' : 'Показати вкладені задачі'}
        aria-label={showTasks ? 'Сховати вкладені задачі' : 'Показати вкладені задачі'} aria-pressed={Boolean(showTasks)}
        className={fanButton + (showTasks ? ' graph-note-toggle-active' : '')}
        style={{ top: 25, left: 28 }} onClick={event => { event.stopPropagation(); onToggleTasks(card.id); }}>
        <ListTodo className="h-4 w-4" />
      </button>}
      <button type="button" title="Додати дочірню нотатку" aria-label="Додати дочірню нотатку" className={fanButton}
        style={{ top: 76, left: 27 }} onClick={event => { event.stopPropagation(); onAddChild(card.id); }}>
        <FilePlus2 className="h-4 w-4" />
      </button>
      {onAlignBranch && <button type="button" title="Вирівняти гілку" aria-label="Вирівняти гілку" className={fanButton}
        style={{ top: 100, left: 4 }} onClick={event => { event.stopPropagation(); onAlignBranch(card.id); }}>
        <AlignHorizontalSpaceAround className="h-4 w-4" />
      </button>}
      {pinned && <button type="button" aria-label="Закрити налаштування" title="Закрити"
        onClick={event => { event.stopPropagation(); setPinned(false); setHovered(false); }}
        className="absolute -bottom-3 left-0 h-5 w-5 rounded-full bg-[#30464b] text-xs text-slate-300">×</button>}
    </div>
    <button type="button" aria-label="Налаштування нотатки" aria-expanded={settings}
      onClick={event => { event.stopPropagation(); setPinned(!pinned); }}
      className="graph-note-settings nodrag nopan absolute left-full top-1/2 z-20 flex h-10 w-5 -translate-y-1/2 items-center justify-center rounded-r-full graph-note-action">
      <Settings2 className="h-3.5 w-3.5" />
    </button>
  </div>;
});
