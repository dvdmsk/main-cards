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
  const taskColor = parentColor ?? '#5ddbc3';
  const linkColor = hovered?.nodeColors?.get(id) ?? parentColor ?? hovered?.color ?? '#5ddbc3';
  return <div style={{ '--task-color': taskColor, '--task-link-color': linkColor } as React.CSSProperties}
    className={"graph-task-surface relative w-[190px] rounded-xl border p-3 text-slate-100 shadow-sm transition-shadow " + (related ? "graph-task-related" : "")}>
    <Handle type="target" position={Position.Top} className="graph-task-handle !h-3 !w-5 !border-[#18272e]" />
    <div className="flex items-start gap-2">
      <Icon className="graph-task-icon mt-0.5 h-4 w-4 shrink-0" />
      <span className={'line-clamp-3 break-words text-sm ' + (task.item.isCompleted ? 'line-through text-slate-400' : '')}>{task.item.text}</span>
    </div>
  </div>;
});
