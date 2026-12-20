import { memo, useCallback, useEffect, useMemo } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Node,
  type NodeProps,
  type OnNodeDrag,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  CheckCircle2,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Plus,
} from 'lucide-react';
import { formatShortTimestamp, stripMarkdownPreview } from '../lib/clipboard';
import { getAutoLayoutedElements } from '../lib/graphLayout';
import { computeCardStats } from '../lib/tree';
import type { CardItem, CardPosition } from '../types/card';
import { SmartEdge, type SmartEdgeType } from './SmartEdge';

interface MindCardNodeData extends Record<string, unknown> {
  card: CardItem;
  isSelected: boolean;
  childCount: number;
  onAddChild: (parentId: string) => void;
}

type MindCardNode = Node<MindCardNodeData, 'mindCard'>;

const FIT_VIEW_OPTIONS = { padding: 0.22 };
const PRO_OPTIONS = { hideAttribution: true };

const MindCardNodeComponent = memo(function MindCardNodeComponent({
  data,
}: NodeProps<MindCardNode>) {
  const { card, isSelected, childCount, onAddChild } = data;
  const stats = useMemo(() => computeCardStats(card), [card]);
  const preview = useMemo(
    () => stripMarkdownPreview(card.contentMarkdown, 84),
    [card.contentMarkdown],
  );
  const shortDate = useMemo(
    () => formatShortTimestamp(card.copiedAt),
    [card.copiedAt],
  );

  return (
    <div
      className={`group relative w-[248px] rounded-xl border bg-[#161b26] p-3 text-left transition-colors ${
        isSelected
          ? 'border-indigo-500 shadow-[0_0_0_1px_rgba(99,102,241,0.5)]'
          : 'border-[#262d3d] hover:border-indigo-400/50'
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-2 !w-2 !border-[#0d1017] !bg-indigo-400"
      />

      <div className="mb-1 flex items-start justify-between gap-2">
        <h3 className="line-clamp-1 text-sm font-semibold text-slate-100">
          {card.title}
        </h3>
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

      <p className="mb-2.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
        {preview}
      </p>

      {stats.total > 0 && (
        <div className="mb-2 h-1 w-full overflow-hidden rounded-full bg-[#262d3d]">
          <div
            className="h-full rounded-full bg-emerald-500"
            style={{ width: `${stats.percent}%` }}
          />
        </div>
      )}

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
            <span className="rounded bg-[#1f2635] px-1 py-0.5 text-slate-400">
              +{childCount}
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddChild(card.id);
            }}
            title="Додати дочірню карточку"
            className="flex h-4 w-4 items-center justify-center rounded bg-[#1f2635] text-slate-300 opacity-0 transition-opacity hover:bg-indigo-600 hover:text-white group-hover:opacity-100"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2 !w-2 !border-[#0d1017] !bg-indigo-400"
      />
    </div>
  );
});

const nodeTypes = {
  mindCard: MindCardNodeComponent,
};

const edgeTypes = {
  smart: SmartEdge,
};

interface CanvasGraphInnerProps {
  cards: CardItem[];
  selectedCardId: string | null;
  onSelectCard: (id: string) => void;
  onAddChild: (parentId: string) => void;
  onMoveNode: (id: string, position: CardPosition) => void;
  onResetLayout: () => void;
}

function CanvasGraphInner({
  cards,
  selectedCardId,
  onSelectCard,
  onAddChild,
  onMoveNode,
  onResetLayout,
}: CanvasGraphInnerProps) {
  const { fitView } = useReactFlow();

  const { initialNodes, initialEdges } = useMemo(() => {
    const childCounts = new Map<string, number>();
    for (const c of cards) {
      if (c.parentId) {
        childCounts.set(c.parentId, (childCounts.get(c.parentId) ?? 0) + 1);
      }
    }

    const validIds = new Set(cards.map((c) => c.id));
    const rawNodes: MindCardNode[] = cards.map((card) => ({
      id: card.id,
      type: 'mindCard',
      position: card.position ?? { x: 0, y: 0 },
      data: {
        card,
        isSelected: card.id === selectedCardId,
        childCount: childCounts.get(card.id) ?? 0,
        onAddChild,
      },
    }));

    const childrenByParent = new Map<string, CardItem[]>();
    for (const c of cards) {
      if (c.parentId && validIds.has(c.parentId)) {
        const list = childrenByParent.get(c.parentId) ?? [];
        list.push(c);
        childrenByParent.set(c.parentId, list);
      }
    }
    for (const list of childrenByParent.values()) {
      list.sort((a, b) => a.order - b.order || a.copiedAt.localeCompare(b.copiedAt));
    }

    const rawEdges: SmartEdgeType[] = [];
    for (const [parentId, siblings] of childrenByParent.entries()) {
      siblings.forEach((c, idx) => {
        const isHighlighted = c.id === selectedCardId || parentId === selectedCardId;
        const strokeColor = isHighlighted ? '#818cf8' : '#475569';
        rawEdges.push({
          id: `e-${parentId}-${c.id}`,
          source: parentId,
          target: c.id,
          type: 'smart',
          data: {
            siblingIndex: idx,
            siblingCount: siblings.length,
            isHighlighted,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 14,
            height: 14,
            color: strokeColor,
          },
          style: {
            stroke: strokeColor,
            strokeWidth: isHighlighted ? 2.2 : 1.6,
          },
        });
      });
    }

    const hasMissingPositions = cards.some((c) => !c.position);
    if (hasMissingPositions && rawNodes.length > 0) {
      const auto = getAutoLayoutedElements(rawNodes, rawEdges, 'TB');
      const mergedNodes = auto.nodes.map((n) => {
        const saved = cards.find((c) => c.id === n.id)?.position;
        return saved ? { ...n, position: saved } : n;
      });
      return { initialNodes: mergedNodes, initialEdges: auto.edges };
    }

    return { initialNodes: rawNodes, initialEdges: rawEdges };
  }, [cards, selectedCardId, onAddChild]);

  const [nodes, setNodes, onNodesChange] = useNodesState<MindCardNode>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<SmartEdgeType>(initialEdges);

  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  const handleAutoLayout = useCallback(() => {
    onResetLayout();
    setTimeout(() => {
      fitView({ padding: 0.2, duration: 300 });
    }, 60);
  }, [fitView, onResetLayout]);

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: MindCardNode) => onSelectCard(node.id),
    [onSelectCard],
  );

  const handleNodeDragStop: OnNodeDrag<MindCardNode> = useCallback(
    (_event, node) => onMoveNode(node.id, node.position),
    [onMoveNode],
  );

  return (
    <div className="relative h-full w-full bg-[#0d1017]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
        onNodeDragStop={handleNodeDragStop}
        fitView
        fitViewOptions={FIT_VIEW_OPTIONS}
        minZoom={0.2}
        maxZoom={1.8}
        onlyRenderVisibleElements
        proOptions={PRO_OPTIONS}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.2}
          color="#1e2534"
        />
        <Controls position="bottom-left" showInteractive={false} />
      </ReactFlow>

      <button
        type="button"
        onClick={handleAutoLayout}
        title="Автоматично вирівняти граф"
        className="absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-lg border border-[#262d3d] bg-[#161b26] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-indigo-500/50 hover:text-white"
      >
        <LayoutGrid className="h-3.5 w-3.5 text-indigo-400" />
        Вирівняти
      </button>
    </div>
  );
}

export const CanvasGraph = memo(function CanvasGraph(props: CanvasGraphInnerProps) {
  return (
    <ReactFlowProvider>
      <CanvasGraphInner {...props} />
    </ReactFlowProvider>
  );
});
