import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type OnConnectEnd,
  type OnNodeDrag,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { LayoutGrid, Plus } from 'lucide-react';
import { EdgeNodesContext } from '../../contexts/EdgeNodesContext';
import { buildGraphElements } from '../../lib/graphBuilder';
import { isValidCardConnection } from '../../lib/tree';
import type { CardItem, CardPosition } from '../../types/card';
import { ActionMenu } from '../ui/ActionMenu';
import { EdgeDisconnectModal } from './EdgeDisconnectModal';
import { MindCardNodeComponent, type MindCardNode } from './MindCardNode';
import { SmartEdge, type SmartEdgeType } from './SmartEdge';

const FIT_VIEW_OPTIONS = { padding: 0.22 };
const PRO_OPTIONS = { hideAttribution: true };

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
  onAddChild: (parentId: string | null) => void;
  onMoveNode: (id: string, position: CardPosition) => void;
  onResetLayout: () => void;
  onDeleteCard: (id: string) => void;
  onConnectCards: (parentId: string, childId: string) => void;
  onDisconnectCards: (parentId: string, childId: string) => void;
}

function CanvasGraphInner({
  cards,
  selectedCardId,
  onSelectCard,
  onAddChild,
  onMoveNode,
  onResetLayout,
  onDeleteCard,
  onConnectCards,
  onDisconnectCards,
}: CanvasGraphInnerProps) {
  const [selectedEdge, setSelectedEdge] = useState<{ source: string; target: string } | null>(null);
  const { fitView } = useReactFlow();

  const { nodes: initialNodes, edges: initialEdges } = useMemo(
    () =>
      buildGraphElements(cards, selectedCardId, {
        onAddChild,
        onSelectCard,
        onDeleteCard,
      }),
    [cards, selectedCardId, onAddChild, onSelectCard, onDeleteCard],
  );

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

  const isValidConnection = useCallback(
    (connection: Connection | SmartEdgeType) =>
      Boolean(
        connection.source &&
          connection.target &&
          isValidCardConnection(cards, connection.source, connection.target),
      ),
    [cards],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (isValidConnection(connection)) onConnectCards(connection.source, connection.target);
    },
    [isValidConnection, onConnectCards],
  );

  const handleConnectEnd: OnConnectEnd = useCallback(
    (event, state) => {
      if (state.isValid || state.fromHandle?.id !== 'connect' || !state.fromNode) return;
      const point = 'changedTouches' in event ? event.changedTouches[0] : event;
      if (!point) return;
      const target = document
        .elementFromPoint(point.clientX, point.clientY)
        ?.closest('.react-flow__node')
        ?.getAttribute('data-id');
      const source = state.fromNode.id;
      if (target && isValidCardConnection(cards, source, target)) {
        onConnectCards(source, target);
      }
    },
    [cards, onConnectCards],
  );

  const handleNodeDragStop: OnNodeDrag<MindCardNode> = useCallback(
    (_event, node) => onMoveNode(node.id, node.position),
    [onMoveNode],
  );

  return (
    <div className="mind-graph relative h-full w-full">
      <ActionMenu
        showButton={false}
        className="h-full w-full"
        label="Дії з полотном"
        actions={[
          { label: 'Додати нотатку', icon: <Plus className="h-4 w-4" />, onSelect: () => onAddChild(null) },
          { label: 'Вирівняти', icon: <LayoutGrid className="h-4 w-4" />, onSelect: handleAutoLayout },
        ]}
      >
        <EdgeNodesContext.Provider value={initialNodes}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeClickDistance={12}
            nodeDragThreshold={8}
            paneClickDistance={8}
            onNodeClick={handleNodeClick}
            onEdgeClick={(_event, edge) =>
              setSelectedEdge({ source: edge.source, target: edge.target })
            }
            onNodeDragStop={handleNodeDragStop}
            onConnect={handleConnect}
            onConnectEnd={handleConnectEnd}
            isValidConnection={isValidConnection}
            connectionRadius={24}
            fitView
            fitViewOptions={FIT_VIEW_OPTIONS}
            minZoom={0.2}
            maxZoom={1.8}
            onlyRenderVisibleElements
            proOptions={PRO_OPTIONS}
          >
            <Background
              variant={BackgroundVariant.Lines}
              gap={32}
              size={1}
              color="rgba(80, 168, 151, 0.24)"
            />
            <Controls position="bottom-left" showInteractive={false} />
          </ReactFlow>
        </EdgeNodesContext.Provider>
      </ActionMenu>

      {selectedEdge && (
        <EdgeDisconnectModal
          sourceTitle={cards.find((card) => card.id === selectedEdge.source)?.title ?? ''}
          targetTitle={cards.find((card) => card.id === selectedEdge.target)?.title ?? ''}
          onCancel={() => setSelectedEdge(null)}
          onDisconnect={() => {
            onDisconnectCards(selectedEdge.source, selectedEdge.target);
            setSelectedEdge(null);
          }}
        />
      )}

      <button
        type="button"
        onClick={handleAutoLayout}
        title="Автоматично вирівняти граф"
        className="absolute right-3 top-3 z-10 inline-flex h-11 items-center gap-2 rounded-xl border border-[#39545a] bg-[#263940] px-3 text-sm font-semibold text-slate-300 transition-colors hover:border-indigo-500/50 hover:text-white"
      >
        <LayoutGrid className="h-5 w-5 text-indigo-400" />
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
