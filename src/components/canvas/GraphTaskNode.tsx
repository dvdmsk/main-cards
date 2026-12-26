import { memo } from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { CheckSquare, Square } from 'lucide-react';
import type { GraphTask } from '../../lib/graphTasks';

export type GraphTaskNodeType = Node<{ task: GraphTask }, 'graphTask'>;

export const GraphTaskNode = memo(function GraphTaskNode({ data }: NodeProps<GraphTaskNodeType>) {
  const { task } = data;
  const Icon = task.item.isCompleted ? CheckSquare : Square;
  return <div className="relative w-[190px] rounded-xl border border-teal-600/50 bg-[#203b3d] p-3 text-slate-100 shadow-sm">
    <Handle type="target" position={Position.Top} className="!h-3 !w-5 !border-[#18272e] !bg-teal-400" />
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
      <span className={'line-clamp-3 break-words text-sm ' + (task.item.isCompleted ? 'line-through text-slate-400' : '')}>{task.item.text}</span>
    </div>
  </div>;
});
