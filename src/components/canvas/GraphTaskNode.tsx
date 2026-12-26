import { memo, useContext } from 'react';
import { HoveredEdgeContext } from '../../contexts/HoveredEdgeContext';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { CheckSquare, Square } from 'lucide-react';
import type { GraphTask } from '../../lib/graphTasks';

export type GraphTaskNodeType = Node<{ task: GraphTask; parentColor?: string }, 'graphTask'>;

export const GraphTaskNode = memo(function GraphTaskNode({ id, data }: NodeProps<GraphTaskNodeType>) {
  const { task, parentColor } = data;
  const hovered = useContext(HoveredEdgeContext);
  const related = hovered?.nodes.has(id) ?? false;
  const Icon = task.item.isCompleted ? CheckSquare : Square;
  const linkColor = hovered?.nodeColors?.get(id) ?? parentColor ?? hovered?.color;
  const style: React.CSSProperties = {
    ...(parentColor ? { '--task-color': parentColor } : {}),
    ...(linkColor ? { '--task-link-color': linkColor } : {}),
  } as React.CSSProperties;
  return <div style={style}
    className={"graph-task-surface relative w-[190px] rounded-xl border p-3 text-slate-100 shadow-sm transition-shadow " + (related ? "graph-task-related" : "")}>
    <span aria-hidden="true" className="graph-card-shimmer pointer-events-none absolute inset-0 overflow-hidden rounded-xl" />
    <Handle type="target" position={Position.Top} className="graph-task-handle !h-3 !w-5 !border-[#18272e]" />
    <div className="flex items-start gap-2">
      <Icon className="graph-task-icon mt-0.5 h-4 w-4 shrink-0" />
      <span className={'line-clamp-3 break-words text-sm ' + (task.item.isCompleted ? 'line-through text-slate-400' : '')}>{task.item.text}</span>
    </div>
  </div>;
});
