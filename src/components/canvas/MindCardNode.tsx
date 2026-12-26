import { memo, useEffect, useMemo, useState } from 'react';
import { Handle, Position, useUpdateNodeInternals, type Node, type NodeProps } from '@xyflow/react';
import { CheckCircle2, ChevronDown, Image as ImageIcon, Link2, ListTodo, Palette, Plus, Settings2, Trash2, FilePlus2 } from 'lucide-react';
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
  onLinkNote?: (id: string) => void;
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
  const { card, isSelected, childCount, onAddChild, onAddTask, onVisual, onLinkNote, onToggleTasks, showTasks, taskCount, onDeleteCard } = data;
  const [settings, setSettings] = useState(false);
  const updateInternals = useUpdateNodeInternals();
  useEffect(() => { updateInternals(card.id); }, [card.id, settings, card.graphVisual, updateInternals]);
  const stats = useMemo(() => computeCardStats(card), [card]);
  const preview = useMemo(() => stripMarkdownPreview(card.contentMarkdown, 84), [card.contentMarkdown]);
  const shortDate = useMemo(() => formatShortTimestamp(card.copiedAt), [card.copiedAt]);
  const actionClass = 'nodrag nopan flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-slate-200 hover:bg-[#304b51]';

  return <div
    onContextMenu={event => { event.preventDefault(); event.stopPropagation(); setSettings(true); }}
    className={'group relative w-[248px] rounded-xl border bg-[#263940] text-left transition-colors ' +
      (isSelected ? 'border-teal-400 shadow-[0_0_0_1px_rgba(45,212,191,0.4)]' : 'border-[#39545a] hover:border-teal-700')}>
    <Handle type="target" position={Position.Top} title="Точка підключення"
      className="!h-3 !w-6 !rounded-full !border-[#18272e] !bg-teal-500" />
    <NoteVisualBanner card={card} />
    <div className="relative p-3 pr-9">
      <button type="button" aria-label="Налаштування нотатки" aria-expanded={settings} title="Налаштування нотатки"
        onClick={event => { event.stopPropagation(); setSettings(value => !value); }}
        className={'nodrag nopan absolute right-0 top-2 flex h-9 w-8 items-center justify-center rounded-l-full border border-r-0 border-[#4b636d] text-teal-300 transition-colors ' +
          (settings ? 'bg-teal-800' : 'bg-[#30464b] hover:bg-teal-800')}>
        <Settings2 className="h-4 w-4" />
      </button>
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
        {card.links.length > 0 && <span className="inline-flex items-center gap-0.5"><Link2 className="h-3 w-3" />{card.links.length}</span>}
        {card.images.length > 0 && <span className="inline-flex items-center gap-0.5"><ImageIcon className="h-3 w-3" />{card.images.length}</span>}
        {childCount > 0 && <span>+{childCount}</span>}
      </div>
    </div>
    {settings && <div className="nodrag nopan space-y-0.5 border-t border-[#39545a] bg-[#20343b] p-2">
      {onToggleTasks && <button type="button" className={actionClass} aria-pressed={Boolean(showTasks)}
        onClick={event => { event.stopPropagation(); onToggleTasks(card.id); }}>
        <ListTodo className="h-4 w-4 text-teal-300" />
        {showTasks ? 'Сховати задачі' : 'Показати задачі'} ({taskCount ?? 0})
        <ChevronDown className={'ml-auto h-3.5 w-3.5 ' + (showTasks ? 'rotate-180' : '')} />
      </button>}
      {onAddTask && <button type="button" className={actionClass} onClick={event => { event.stopPropagation(); onAddTask(card.id); }}>
        <Plus className="h-4 w-4" /> Додати задачу
      </button>}
      <button type="button" className={actionClass} onClick={event => { event.stopPropagation(); onAddChild(card.id); }}>
        <FilePlus2 className="h-4 w-4" /> Додати дочірню нотатку
      </button>
      {onVisual && <button type="button" className={actionClass} onClick={event => { event.stopPropagation(); onVisual(card.id); }}>
        <Palette className="h-4 w-4" /> Змінити позначку
      </button>}
      {onLinkNote && <button type="button" className={actionClass} onClick={event => { event.stopPropagation(); onLinkNote(card.id); }}>
        <Link2 className="h-4 w-4" /> Зв’язати з нотаткою
      </button>}
      <div className="relative">
        <Handle type="source" id="connect" position={Position.Right}
          title="Перетягни до іншої нотатки або задачі"
          style={{ position: 'static', transform: 'none' }}
          className="nodrag nopan !flex !h-9 !w-full !items-center !justify-start !gap-2.5 !rounded-lg !border-0 !bg-transparent !px-2.5 !text-left !text-xs !text-slate-200 hover:!bg-[#304b51]">
          <Link2 className="pointer-events-none h-4 w-4" /> <span className="pointer-events-none">Перетягни для зв’язку</span>
        </Handle>
      </div>
      <button type="button" className={actionClass + ' !text-rose-300'} onClick={event => { event.stopPropagation(); onDeleteCard(card.id); }}>
        <Trash2 className="h-4 w-4" /> Видалити нотатку
      </button>
    </div>}
    <Handle type="source" position={Position.Bottom} isConnectable={false}
      className="!h-2 !w-2 !border-[#18272e] !bg-teal-500" />
  </div>;
});
