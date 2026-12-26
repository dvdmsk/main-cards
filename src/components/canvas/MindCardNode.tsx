import { memo, useMemo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { CheckCircle2, Eye, EyeOff, Image as ImageIcon, Link2, ListTodo, Pencil, Plus, Trash2 } from 'lucide-react';
import { formatShortTimestamp, stripMarkdownPreview } from '../../lib/clipboard';
import { computeCardStats } from '../../lib/tree';
import type { CardItem } from '../../types/card';
import { NoteVisualMark } from './NoteVisual';
import { ActionMenu } from '../ui/ActionMenu';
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
  const { card, isSelected, childCount, onAddChild, onAddTask, onVisual, onToggleTasks, showTasks, taskCount, onSelectCard, onDeleteCard } = data;
  const stats = useMemo(() => computeCardStats(card), [card]);
  const preview = useMemo(
    () => stripMarkdownPreview(card.contentMarkdown, 84),
    [card.contentMarkdown],
  );
  const shortDate = useMemo(() => formatShortTimestamp(card.copiedAt), [card.copiedAt]);

  return (
    <ActionMenu
      showButton={false}
      label="Дії з нотаткою"
      actions={[
        { label: 'Редагувати', icon: <Pencil className="h-4 w-4" />, onSelect: () => onSelectCard(card.id) },
        { label: 'Додати дочірню', icon: <Plus className="h-4 w-4" />, onSelect: () => onAddChild(card.id) },
        ...(onVisual ? [{ label: 'Позначка в графі', icon: <Pencil className="h-4 w-4" />, onSelect: () => onVisual(card.id) }] : []),
        ...(onAddTask ? [{ label: 'Додати задачу', icon: <Plus className="h-4 w-4" />, onSelect: () => onAddTask(card.id) }] : []),
        { label: 'Видалити', icon: <Trash2 className="h-4 w-4" />, onSelect: () => onDeleteCard(card.id), danger: true },
      ]}
    >
      <div
        className={`group relative w-[248px] rounded-xl border bg-[#263940] p-3 text-left transition-colors ${
          isSelected
            ? 'border-indigo-500 shadow-[0_0_0_1px_rgba(99,102,241,0.5)]'
            : 'border-[#39545a] hover:border-indigo-400/50'
        }`}
      >
        <Handle
          type="target"
          position={Position.Top}
          title="Точка підключення"
          className="!h-3 !w-6 !rounded-full !border-[#18272e] !bg-indigo-400"
        />

        <div className="mb-1 flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2"><NoteVisualMark card={card} /><h3 className="line-clamp-1 text-sm font-semibold text-slate-100">{card.title}</h3></div>
          {stats.total > 0 && (
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                stats.completed === stats.total
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-indigo-500/15 text-indigo-300'
              }`}
            >
              <CheckCircle2 className="h-2.5 w-2.5" />
              {stats.completed}/{stats.total}
            </span>
          )}
        </div>

        <p className="mb-2.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{preview}</p>

        {stats.total > 0 && <TaskProgressBar percent={stats.percent} className="mb-2 h-1 w-full" />}

        <div className="flex items-center justify-between text-[10px] text-slate-500">
          <span>{shortDate}</span>
          <div className="flex items-center gap-2">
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
              <span className="rounded bg-[#304650] px-1 py-0.5 text-slate-400">
                +{childCount}
              </span>
            )}
          </div>
        </div>

        <Handle
          type="source"
          position={Position.Bottom}
          isConnectable={false}
          className="!h-2 !w-2 !border-[#18272e] !bg-indigo-400"
        />

        <div className="absolute -right-3.5 top-1/2 flex -translate-y-1/2 flex-col items-center gap-1.5">
          {onToggleTasks && Boolean(taskCount) && <button type="button" onClick={event => { event.stopPropagation(); onToggleTasks(card.id); }}
            title={showTasks ? 'Сховати задачі нотатки' : 'Показати задачі нотатки'}
            aria-label={showTasks ? 'Сховати задачі нотатки' : 'Показати задачі нотатки'} aria-pressed={showTasks}
            className="nodrag nopan flex h-7 w-7 items-center justify-center rounded-full border border-[#4b636d] bg-[#203b3d] text-teal-300 shadow-md hover:bg-teal-700 hover:text-white">
            {showTasks ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </button>}
          {onAddTask && <button type="button" onClick={event => { event.stopPropagation(); onAddTask(card.id); }}
            title="Додати задачу" aria-label="Додати задачу до нотатки"
            className="nodrag nopan flex h-7 w-7 items-center justify-center rounded-full border border-[#4b636d] bg-[#203b3d] text-teal-300 shadow-md hover:bg-teal-700 hover:text-white">
            <ListTodo className="h-3.5 w-3.5" />
          </button>}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddChild(card.id);
            }}
            title="Додати дочірню нотатку"
            aria-label="Додати дочірню нотатку"
            className="nodrag nopan flex h-7 w-7 items-center justify-center rounded-full border border-[#4b636d] bg-[#1e2536] text-indigo-300 shadow-md transition-colors hover:border-indigo-400 hover:bg-indigo-600 hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>

          <Handle
            type="source"
            id="connect"
            position={Position.Right}
            style={{ position: 'static', transform: 'none' }}
            title="Перетягни до верхнього краю іншої нотатки"
            className="nodrag nopan !flex !h-7 !w-7 !items-center !justify-center !rounded-full !border !border-[#4b636d] !bg-[#1e2536] !text-indigo-300 !shadow-md transition-colors hover:!border-indigo-400 hover:!bg-indigo-600 hover:!text-white"
          >
            <Link2 className="pointer-events-none h-3.5 w-3.5" />
          </Handle>
        </div>
      </div>
    </ActionMenu>
  );
});
