import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  type Node,
  type Edge,
  type OnConnectEnd,
  type OnNodeDrag,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { FilePlus2, ListPlus, LayoutGrid, Plus, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Sparkles } from 'lucide-react';
import { HoveredEdgeContext } from '../../contexts/HoveredEdgeContext';
import { EdgeNodesContext, EdgeSidesContext } from '../../contexts/EdgeNodesContext';
import { adaptiveGraphLayout, type LayoutDirection } from '../../lib/adaptiveGraphLayout';
import { buildGraphElements } from '../../lib/graphBuilder';
import { isValidCardConnection } from '../../lib/tree';
import { noteColor, siblingConnectionSides, type Side } from '../../lib/graphConnection';
import type { CardItem, CardPosition, WorkspaceMember } from '../../types/card';
import { ActionMenu } from '../ui/ActionMenu';
import { EdgeDisconnectModal } from './EdgeDisconnectModal';
import { MindCardNodeComponent } from './MindCardNode';
import { SmartEdge } from './SmartEdge';
import { GraphTaskNode } from './GraphTaskNode';
import { graphTasks, taskGraphElements, type GraphTask } from '../../lib/graphTasks';
import type { StandaloneTask } from '../../hooks/useStandaloneTasks';
import { createId } from '../../lib/tree';
import { setTaskCompletion } from '../../lib/taskHistory';
import { Modal } from '../ui/Modal';
import { NoteVisualDialog } from './NoteVisual';
import { TaskDetailModal } from '../tasks/TaskDetailModal';
import { taskAttachmentKey, standaloneAttachmentKey } from '../../lib/taskAttachments';
import { readJsonStorage, writeJsonStorage } from '../../lib/storage';

const FIT_VIEW_OPTIONS = { padding: 0.22 };
const PRO_OPTIONS = { hideAttribution: true };

const nodeTypes = {
  mindCard: MindCardNodeComponent,
  graphTask: GraphTaskNode,
};

const edgeTypes = {
  smart: SmartEdge,
};

interface CanvasGraphInnerProps {
  cards: CardItem[];
  tasks: StandaloneTask[];
  members?: WorkspaceMember[];
  userId?: string | null;
  taskError: string;
  onSaveTask: (task: StandaloneTask) => Promise<void>;
  onUpdateCard: (id: string, patch: Partial<CardItem>) => Promise<void>;
  onAddTask: (text: string) => Promise<void>;
  onDetachTask: (card: CardItem, todoId: string) => Promise<void>;
  onDeleteTask: (task: GraphTask) => Promise<void>;
  onError: (message: string) => void;
  selectedCardId: string | null;
  onSelectCard: (id: string) => void;
  onAddChild: (parentId: string | null) => void;
  onMoveNode: (id: string, position: CardPosition) => void;
  onApplyCardLayouts: (patches: Map<string, Partial<CardItem>>) => Promise<void>;
  onConnectCards: (parentId: string, childId: string) => void;
  onDisconnectCards: (parentId: string, childId: string) => void;
}

function CanvasGraphInner({
  cards, tasks, members = [], userId = null, taskError, onSaveTask, onUpdateCard, onAddTask, onDetachTask, onDeleteTask, onError,
  selectedCardId,
  onSelectCard,
  onAddChild,
  onMoveNode,
  onApplyCardLayouts,
  onConnectCards,
  onDisconnectCards,
}: CanvasGraphInnerProps) {
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<{ source: string; target: string; color?: string } | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<{ source: string; target: string; color?: string } | null>(null);
  const [noteVisibility, setNoteVisibility] = useState<Record<string, boolean>>(() =>
    readJsonStorage('mindcards_graph_visible_notes_v2', () => {
      const previous = readJsonStorage<Record<string, boolean>>('mindcards_graph_note_visibility', () => ({}));
      const wasShowingAll = readJsonStorage('mindcards_graph_show_tasks', () => false);
      return { ...Object.fromEntries(cards.map(card => [card.id, wasShowingAll])), ...previous };
    }));
  const [visualCardId, setVisualCardId] = useState<string | null>(null);
  const visualCard = cards.find(card => card.id === visualCardId);
  const [taskEditor, setTaskEditor] = useState<{ task?: GraphTask; noteId: string | null; text: string; completed: boolean } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const draftNewTaskId = useMemo(() => createId(), [Boolean(taskEditor && !taskEditor.task)]);
  const [deleting, setDeleting] = useState(false);
  const { fitView, getViewport, setViewport } = useReactFlow();
  const touchPan = useRef<{
    pointers: Map<number, { x: number; y: number }>;
    start: { x: number; y: number; distance: number };
    viewport: { x: number; y: number; zoom: number };
    frame: number | null;
    next: { x: number; y: number; zoom: number } | null;
  } | null>(null);

  useEffect(() => () => {
    if (touchPan.current?.frame != null) cancelAnimationFrame(touchPan.current.frame);
  }, []);

  const startTouchPan = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch') return;
    const target = event.target as Element;
    if (!touchPan.current && (!target.classList.contains('react-flow__pane') ||
      target.closest('button, .react-flow__node, .react-flow__edge, .react-flow__panel'))) return;
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    const gesture = touchPan.current;
    if (!gesture) {
      touchPan.current = { pointers: new Map([[event.pointerId, point]]), start: { ...point, distance: 0 },
        viewport: getViewport(), frame: null, next: null };
    } else {
      gesture.pointers.set(event.pointerId, point);
      const [a, b] = [...gesture.pointers.values()];
      if (a && b) {
        gesture.start = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
        gesture.viewport = gesture.next ?? getViewport();
      }
    }
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveTouchPan = (event: React.PointerEvent<HTMLDivElement>) => {
    const gesture = touchPan.current;
    if (!gesture?.pointers.has(event.pointerId)) return;
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    gesture.pointers.set(event.pointerId, { x: event.clientX - rect.left, y: event.clientY - rect.top });
    const [a, b] = [...gesture.pointers.values()];
    const center = b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a;
    const distance = b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    const v = gesture.viewport;
    const zoom = gesture.start.distance && distance
      ? Math.max(.2, Math.min(1.8, v.zoom * distance / gesture.start.distance)) : v.zoom;
    gesture.next = {
      x: center.x - (gesture.start.x - v.x) * zoom / v.zoom,
      y: center.y - (gesture.start.y - v.y) * zoom / v.zoom,
      zoom,
    };
    if (gesture.frame === null) gesture.frame = requestAnimationFrame(() => {
      gesture.frame = null;
      if (gesture.next) void setViewport(gesture.next, { duration: 0 });
    });
  };

  const endTouchPan = (event: React.PointerEvent<HTMLDivElement>) => {
    const gesture = touchPan.current;
    if (!gesture?.pointers.delete(event.pointerId)) return;
    event.stopPropagation();
    const [remaining] = [...gesture.pointers.values()];
    if (remaining) {
      gesture.start = { ...remaining, distance: 0 };
      gesture.viewport = gesture.next ?? getViewport();
      return;
    }
    if (gesture.frame !== null) cancelAnimationFrame(gesture.frame);
    if (gesture.next) void setViewport(gesture.next, { duration: 0 });
    touchPan.current = null;
  };
  const [layoutRequest, setLayoutRequest] = useState<{ rootId?: string } | null>(null);
  const alignBranch = useCallback((id: string) => setLayoutRequest({ rootId: id }), []);
  const openNewTask = useCallback((noteId: string | null) => {
    setTaskEditor({ noteId, text: '', completed: false });
  }, []);
  const graphTaskList = useMemo(() => graphTasks(cards, tasks), [cards, tasks]);
  const { visibleTaskNotes, taskCounts, visibleTasks } = useMemo(() => {
    const visibleTaskNotes = new Set(cards.filter(card => noteVisibility[card.id] ?? false).map(card => card.id));
    const taskCounts = new Map<string, number>();
    const noteIds = new Set(cards.map(card => card.id));
    for (const task of graphTaskList) {
      if (task.noteId && noteIds.has(task.noteId)) taskCounts.set(task.noteId, (taskCounts.get(task.noteId) ?? 0) + 1);
    }
    const visibleTasks = graphTaskList.filter(task => task.noteId && noteIds.has(task.noteId)
      ? visibleTaskNotes.has(task.noteId) : true);
    return { visibleTaskNotes, taskCounts, visibleTasks };
  }, [cards, graphTaskList, noteVisibility]);
  const toggleNoteTasks = useCallback((id: string) => {
    setNoteVisibility(previous => {
      const next = { ...previous };
      next[id] = !(previous[id] ?? false);
      writeJsonStorage('mindcards_graph_visible_notes_v2', next);
      return next;
    });
  }, []);
  const { nodes: initialNodes, edges: initialEdges } = useMemo(() => {
    const notes = buildGraphElements(cards, selectedCardId, {
      onAddChild, onSelectCard, onAlignBranch: alignBranch, onAddTask: openNewTask, onVisual: setVisualCardId,
      onToggleTasks: toggleNoteTasks, visibleTaskNotes, taskCounts,
    });
    const taskElements = taskGraphElements(visibleTasks, notes.nodes);
    return {
      nodes: [...notes.nodes, ...taskElements.nodes] as Node[],
      edges: [...notes.edges, ...taskElements.edges] as Edge[],
    };
  }, [cards, selectedCardId, onAddChild, onSelectCard, alignBranch, openNewTask, visibleTasks, visibleTaskNotes, taskCounts, toggleNoteTasks]);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialEdges);
  const nodeById = useMemo(() => new Map(nodes.map(node => [node.id, node])), [nodes]);
  const topology = useMemo(() => edges.map(e => JSON.stringify([e.source, e.target])).sort().join('|'), [edges]);
  const [lockedSides, setLockedSides] = useState<{ topology: string; sides: Map<string, Side> } | null>(null);
  const edgeSides = useMemo(() => lockedSides?.topology === topology
    ? lockedSides.sides : siblingConnectionSides(nodeById, edges), [lockedSides, topology, nodeById, edges]);
  const isCoarsePointer = useMemo(() => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches, []);
  const highlight = useMemo(() => {
    if (!hoveredNode && !hoveredEdge) return null;
    const nodeIds = new Set<string>();
    const edgeIds = new Set<string>();
    const nodeColors = new Map<string, string>();
    const cardColorById = new Map(cards.map(card => [card.id, noteColor(card.graphColor)]));

    if (hoveredEdge && !hoveredNode) {
      for (const edge of edges) {
        if (edge.source === hoveredEdge.source && edge.target === hoveredEdge.target) {
          edgeIds.add(edge.id);
          nodeIds.add(edge.source);
          nodeIds.add(edge.target);
          const c = hoveredEdge.color ?? cardColorById.get(edge.source);
          if (c) nodeColors.set(edge.target, c);
        }
      }
      return {
        nodes: nodeIds,
        edges: edgeIds,
        color: hoveredEdge.color ?? cardColorById.get(hoveredEdge.source),
        nodeColors,
      };
    }

    if (!hoveredNode) return null;

    // Build outgoing adjacency list for downward-only traversal (node + all descendants)
    const outgoing = new Map<string, Edge[]>();
    for (const edge of edges) {
      const list = outgoing.get(edge.source) ?? [];
      list.push(edge);
      outgoing.set(edge.source, list);
    }

    const queue = [hoveredNode];
    nodeIds.add(hoveredNode);
    const rootColor = cardColorById.get(hoveredNode);
    if (rootColor) nodeColors.set(hoveredNode, rootColor);

    while (queue.length > 0) {
      const current = queue.shift()!;
      const sourceColor = cardColorById.get(current) ?? rootColor;
      for (const edge of outgoing.get(current) ?? []) {
        edgeIds.add(edge.id);
        const edgeColor = typeof edge.style?.stroke === 'string' ? edge.style.stroke : sourceColor;
        // Each child/task uses its direct parent note's color rather than an ancestor's
        if (edgeColor && !cardColorById.has(edge.target)) {
          nodeColors.set(edge.target, edgeColor);
        } else if (cardColorById.has(edge.target)) {
          nodeColors.set(edge.target, cardColorById.get(edge.target)!);
        }
        if (!nodeIds.has(edge.target)) {
          nodeIds.add(edge.target);
          queue.push(edge.target);
        }
      }
    }

    // If hovering a task node itself, color it with its own parent note's color
    if (!cardColorById.has(hoveredNode)) {
      const hoveredTask = graphTaskList.find(t => t.nodeId === hoveredNode);
      const parentColor = hoveredTask?.noteId ? cardColorById.get(hoveredTask.noteId) : undefined;
      if (parentColor) nodeColors.set(hoveredNode, parentColor);
      return { nodes: nodeIds, edges: edgeIds, color: parentColor, nodeColors };
    }

    return { nodes: nodeIds, edges: edgeIds, color: rootColor, nodeColors };
  }, [hoveredNode, hoveredEdge, edges, cards, graphTaskList]);
  const saveGraphTask = useCallback(async (task: GraphTask, patch: Record<string, unknown>) => {
    if (task.cardId) {
      const card = cards.find(item => item.id === task.cardId);
      if (!card) throw new Error('Нотатку не знайдено.');
      await onUpdateCard(card.id, { todos: card.todos.map(todo => todo.id === task.id ? { ...todo, ...patch } : todo) });
    } else {
      await onSaveTask({ ...task.item, ...patch } as StandaloneTask);
    }
  }, [cards, onUpdateCard, onSaveTask]);
  const safely = useCallback((action: Promise<void>) => {
    void action.catch(() => onError('Не вдалося зберегти зміни графа.'));
  }, [onError]);

  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  const handleAutoLayout = useCallback((rootId?: string, direction?: LayoutDirection) => {
    setLockedSides(null);
    const positions = adaptiveGraphLayout(nodes, edges, rootId, direction);
    if (!positions.size) return;
    // Keep the current canvas location when reflowing the whole forest.
    if (!rootId) {
      const ids = [...positions.keys()].filter(id => nodes.some(node => node.id === id));
      const before = new Map(nodes.map(node => [node.id, node.position]));
      const dx = ids.reduce((sum, id) => sum + before.get(id)!.x - positions.get(id)!.x, 0) / ids.length;
      const dy = ids.reduce((sum, id) => sum + before.get(id)!.y - positions.get(id)!.y, 0) / ids.length;
      for (const [id, pos] of positions) positions.set(id, { x: pos.x + dx, y: pos.y + dy });
    }
    const patches = new Map<string, Partial<CardItem>>();
    const taskSaves: Promise<void>[] = [];
    const todosByCard = new Map<string, Map<string, CardPosition>>();
    const cardsById = new Map(cards.map(card => [card.id, card]));
    const tasksByNodeId = new Map(graphTaskList.map(task => [task.nodeId, task]));
    const samePosition = (a: CardPosition | undefined, b: CardPosition) =>
      Boolean(a && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5);
    for (const [id, position] of positions) {
      const card = cardsById.get(id);
      if (card) {
        if (!samePosition(card.position, position)) patches.set(id, { position });
        continue;
      }
      const task = tasksByNodeId.get(id);
      if (!task || samePosition(task.item.graphPosition, position)) continue;
      if (task.cardId) {
        const list = todosByCard.get(task.cardId) ?? new Map<string, CardPosition>();
        list.set(task.id, position); todosByCard.set(task.cardId, list);
      } else {
        taskSaves.push(onSaveTask({ ...task.item, graphPosition: position } as StandaloneTask));
      }
    }
    for (const [cardId, todoPositions] of todosByCard) {
      const card = cards.find(item => item.id === cardId);
      if (card) patches.set(cardId, { ...patches.get(cardId),
        todos: card.todos.map(todo => todoPositions.has(todo.id) ? { ...todo, graphPosition: todoPositions.get(todo.id)! } : todo) });
    }
    setNodes(previous => previous.map(node => positions.has(node.id) ? { ...node, position: positions.get(node.id)! } : node));
    safely(Promise.all([...(patches.size ? [onApplyCardLayouts(patches)] : []), ...taskSaves]).then(() => {
      if (!rootId) setTimeout(() => fitView({ padding: 0.2, duration: 300 }), 80);
    }));
  }, [nodes, edges, cards, graphTaskList, onSaveTask, onApplyCardLayouts, setNodes, safely, fitView]);

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      if (node.type === 'graphTask') {
        const task = graphTaskList.find(item => item.nodeId === node.id);
        if (task) setTaskEditor({ task, noteId: task.noteId, text: task.item.text, completed: task.item.isCompleted });
      } else onSelectCard(node.id);
    }, [onSelectCard, graphTaskList],
  );

  const isValidConnection = useCallback(
    (connection: Connection | Edge) => {
      const task = graphTaskList.find(item => item.nodeId === connection.target);
      if (task) return Boolean(!task.cardId && cards.some(card => card.id === connection.source) && task.noteId !== connection.source);
      return Boolean(connection.source && connection.target && isValidCardConnection(cards, connection.source, connection.target));
    }, [cards, graphTaskList],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!isValidConnection(connection)) return;
      const task = graphTaskList.find(item => item.nodeId === connection.target);
      if (task) safely(saveGraphTask(task, { noteId: connection.source }));
      else onConnectCards(connection.source, connection.target);
    }, [isValidConnection, onConnectCards, graphTaskList, safely, saveGraphTask],
  );

  const handleConnectEnd: OnConnectEnd = useCallback(
    (event, state) => {
      if (state.isValid || state.fromHandle?.id !== 'connect' || !state.fromNode) return;
      const point = 'changedTouches' in event ? event.changedTouches[0] : event;
      if (!point) return;
      const target = document.elementFromPoint(point.clientX, point.clientY)?.closest('.react-flow__node')?.getAttribute('data-id');
      const source = state.fromNode.id;
      if (target && isValidConnection({ source, target, sourceHandle: null, targetHandle: null })) {
        const task = graphTaskList.find(item => item.nodeId === target);
        if (task) safely(saveGraphTask(task, { noteId: source }));
        else onConnectCards(source, target);
      }
    }, [isValidConnection, graphTaskList, safely, saveGraphTask, onConnectCards],
  );

  const handleNodeDragStop: OnNodeDrag<Node> = useCallback(
    (_event, node) => {
      const task = graphTaskList.find(item => item.nodeId === node.id);
      if (task) safely(saveGraphTask(task, { graphPosition: node.position }));
      else onMoveNode(node.id, node.position);
    }, [graphTaskList, safely, saveGraphTask, onMoveNode],
  );

  return (
    <div className="mind-graph relative h-full w-full"
      onPointerDownCapture={startTouchPan}
      onPointerMoveCapture={moveTouchPan}
      onPointerUpCapture={endTouchPan}
      onPointerCancelCapture={endTouchPan}
      onTouchStartCapture={event => { if (touchPan.current) event.stopPropagation(); }}
      onTouchMoveCapture={event => { if (touchPan.current) event.stopPropagation(); }}
      onTouchEndCapture={event => { if (touchPan.current) event.stopPropagation(); }}
    >
      <ActionMenu
        showButton={false}
        disableTouchContextMenu
        className="h-full w-full"
        label="Дії з полотном"
        actions={[
          { label: 'Додати нотатку', icon: <Plus className="h-4 w-4" />, onSelect: () => onAddChild(null) },
          { label: 'Вирівняти', icon: <LayoutGrid className="h-4 w-4" />, onSelect: () => setLayoutRequest({}) },
        ]}
      >
        <HoveredEdgeContext.Provider value={highlight}>
        <EdgeNodesContext.Provider value={nodeById}>
        <EdgeSidesContext.Provider value={edgeSides}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeClickDistance={isCoarsePointer ? 8 : 12}
            nodeDragThreshold={isCoarsePointer ? 3 : 8}
            paneClickDistance={isCoarsePointer ? 5 : 8}
            nodesDraggable
            panOnDrag
            zoomOnPinch
            zoomOnDoubleClick={!isCoarsePointer}
            panOnScroll={false}
            preventScrolling
            onNodeMouseEnter={isCoarsePointer ? undefined : (_event, node) => setHoveredNode(node.id)}
            onNodeMouseLeave={isCoarsePointer ? undefined : () => setHoveredNode(null)}
            onNodeClick={handleNodeClick}
            onEdgeMouseEnter={isCoarsePointer ? undefined : (_event, edge) => setHoveredEdge({ source: edge.source, target: edge.target, color: typeof edge.style?.stroke === 'string' ? edge.style.stroke : undefined })}
            onEdgeMouseLeave={isCoarsePointer ? undefined : () => setHoveredEdge(null)}
            onEdgeClick={(_event, edge) => {
              setSelectedEdge({ source: edge.source, target: edge.target });
              if (isCoarsePointer) {
                setHoveredEdge({ source: edge.source, target: edge.target, color: typeof edge.style?.stroke === 'string' ? edge.style.stroke : undefined });
              }
            }}
            onNodeDragStart={(_event, node) => {
              setLockedSides({ topology, sides: new Map(edgeSides) });
              if (isCoarsePointer) setHoveredNode(node.id);
            }}
            onNodeDragStop={(event, node) => {
              if (isCoarsePointer) setHoveredNode(null);
              handleNodeDragStop(event, node, []);
            }}
            onConnect={handleConnect}
            onConnectEnd={handleConnectEnd}
            isValidConnection={isValidConnection}
            connectionRadius={24}
            fitView
            fitViewOptions={FIT_VIEW_OPTIONS}
            minZoom={0.2}
            maxZoom={1.8}
            onlyRenderVisibleElements={!isCoarsePointer}
            proOptions={PRO_OPTIONS}
          >
            {!isCoarsePointer && (
              <Background
                variant={BackgroundVariant.Lines}
                gap={32}
                size={1}
                color="var(--workspace-grid-color, rgba(80, 168, 151, 0.24))"
              />
            )}
            <Controls position="bottom-left" showInteractive={false} />
          </ReactFlow>
        </EdgeSidesContext.Provider>
        </EdgeNodesContext.Provider>
        </HoveredEdgeContext.Provider>
      </ActionMenu>

      {selectedEdge && (
        <EdgeDisconnectModal
          taskLink={graphTaskList.some(task => task.nodeId === selectedEdge.target)}
          sourceTitle={cards.find(card => card.id === selectedEdge.source)?.title ?? ''}
          targetTitle={graphTaskList.find(task => task.nodeId === selectedEdge.target)?.item.text
            ?? cards.find(card => card.id === selectedEdge.target)?.title ?? ''}
          onCancel={() => {
            setSelectedEdge(null);
            if (isCoarsePointer) setHoveredEdge(null);
          }}
          onDisconnect={() => {
            const task = graphTaskList.find(item => item.nodeId === selectedEdge.target);
            if (task && !task.cardId) safely(saveGraphTask(task, { noteId: null }));
            else if (task?.cardId) {
              const card = cards.find(item => item.id === task.cardId);
              if (card) safely(onDetachTask(card, task.id));
            }
            else onDisconnectCards(selectedEdge.source, selectedEdge.target);
            setSelectedEdge(null);
            if (isCoarsePointer) setHoveredEdge(null);
          }}
        />
      )}
      {taskEditor && taskEditor.task && (() => {
        const activeTask = taskEditor.task;
        const parentCard = activeTask.noteId ? cards.find(c => c.id === activeTask.noteId) : undefined;
        const workspaceId = parentCard?.workspaceId ?? cards[0]?.workspaceId ?? '';
        const standalone = !activeTask.cardId ? tasks.find(t => t.id === activeTask.id) : undefined;
        const attKey = activeTask.cardId
          ? taskAttachmentKey(activeTask.id, activeTask.cardId)
          : standalone ? standaloneAttachmentKey(standalone) : undefined;
        return (
          <TaskDetailModal
            accentColor={parentCard?.graphColor}
            text={activeTask.item.text}
            description={activeTask.item.description ?? ''}
            descriptionImages={activeTask.item.descriptionImages ?? []}
            isCompleted={activeTask.item.isCompleted}
            createdAt={activeTask.item.createdAt}
            plannedDate={activeTask.item.plannedDate}
            assigneeId={activeTask.item.assigneeId ?? null}
            noteId={activeTask.noteId}
            noteTitle={parentCard?.title}
            canChangeNote={!activeTask.cardId}
            cards={cards}
            members={members}
            workspaceId={workspaceId}
            attachmentKey={attKey}
            onClose={() => { if (!confirmDelete && !deleting) setTaskEditor(null); }}
            onOpenNote={activeTask.cardId ? (id) => { setTaskEditor(null); onSelectCard(id); } : undefined}
            onDelete={() => setConfirmDelete(true)}
            onSave={(patch) => {
              const item = setTaskCompletion(activeTask.item, patch.isCompleted, userId);
              const nextPatch: Record<string, unknown> = {
                ...item,
                text: patch.text,
                description: patch.description?.trim() ? patch.description : null,
                descriptionImages: patch.descriptionImages?.length ? patch.descriptionImages : [],
                assigneeId: patch.assigneeId ?? null,
              };
              if (!activeTask.cardId && 'noteId' in patch) nextPatch.noteId = patch.noteId;
              void saveGraphTask(activeTask, nextPatch)
                .then(() => setTaskEditor(null))
                .catch(() => onError('Не вдалося зберегти задачу.'));
            }}
          />
        );
      })()}
      {taskEditor && !taskEditor.task && (
        <TaskDetailModal
          isNew
          accentColor={cards.find(card => card.id === taskEditor.noteId)?.graphColor}
          text={taskEditor.text}
          description=""
          isCompleted={false}
          noteId={taskEditor.noteId ?? null}
          canChangeNote
          cards={cards}
          members={members}
          workspaceId={cards[0]?.workspaceId ?? tasks[0]?.workspaceId}
          attachmentKey={taskAttachmentKey(draftNewTaskId, taskEditor.noteId ?? undefined)}
          onClose={() => setTaskEditor(null)}
          onSave={(patch) => {
            const save = async () => {
              if (patch.noteId) {
                const card = cards.find(item => item.id === patch.noteId);
                if (!card) throw new Error('Нотатку не знайдено.');
                const newTodo = {
                  id: draftNewTaskId,
                  text: patch.text,
                  isCompleted: patch.isCompleted,
                  createdAt: new Date().toISOString(),
                  ...(patch.assigneeId ? { assigneeId: patch.assigneeId } : {}),
                  ...(patch.description?.trim() ? { description: patch.description } : {}),
                  ...(patch.descriptionImages?.length ? { descriptionImages: patch.descriptionImages } : {}),
                };
                await onUpdateCard(card.id, { todos: [...card.todos, newTodo] });
                setNoteVisibility(previous => {
                  const next = { ...previous, [card.id]: true };
                  writeJsonStorage('mindcards_graph_visible_notes_v2', next);
                  return next;
                });
              } else {
                await onAddTask(patch.text);
              }
            };
            void save().then(() => setTaskEditor(null)).catch(() => onError('Не вдалося зберегти задачу.'));
          }}
        />
      )}
      {confirmDelete && taskEditor?.task && <Modal ariaLabel="Видалити задачу" zIndexClass="z-[130]"
        onClose={() => { if (!deleting) setConfirmDelete(false); }}>
        <h2 className="text-lg font-semibold text-white">Видалити задачу?</h2>
        <p className="my-3 break-words text-sm text-slate-300">{taskEditor.task.item.text}</p>
        <p className="text-sm text-slate-400">Цю дію неможливо скасувати.</p>
        <div className="mt-4 flex justify-end gap-3">
          <button type="button" disabled={deleting} onClick={() => setConfirmDelete(false)} className="text-sm text-slate-300">Скасувати</button>
          <button type="button" disabled={deleting} onClick={() => {
            const task = taskEditor.task;
            if (!task) return;
            setDeleting(true);
            void onDeleteTask(task).then(() => { setConfirmDelete(false); setTaskEditor(null); })
              .catch(() => onError('Не вдалося видалити задачу.')).finally(() => setDeleting(false));
          }} className="rounded-lg bg-rose-600 px-3 py-2 text-sm text-white disabled:opacity-50">Видалити задачу</button>
        </div>
      </Modal>}

      {layoutRequest && <Modal ariaLabel="Напрямок вирівнювання" onClose={() => setLayoutRequest(null)}>
        <h2 className="text-lg font-semibold text-white">{layoutRequest.rootId ? 'Вирівняти гілку' : 'Вирівняти граф'}</h2>
        <p className="mt-1 text-sm text-slate-300">Оберіть напрямок розташування дочірніх елементів.</p>
        {([
          { title: 'Горизонтально', options: [
            { direction: 'left', label: 'Ліворуч', icon: ArrowLeft },
            { direction: 'right', label: 'Праворуч', icon: ArrowRight },
          ] },
          { title: 'Вертикально', options: [
            { direction: 'up', label: 'Угору', icon: ArrowUp },
            { direction: 'down', label: 'Униз', icon: ArrowDown },
          ] },
        ] as const).map(group => <div key={group.title} className="mt-4">
          <p className="mb-2 text-xs font-medium text-slate-400">{group.title}</p>
          <div className="grid grid-cols-2 gap-2">
            {group.options.map(({ direction, label, icon: Icon }) => <button key={direction} type="button"
              className="flex items-center justify-center gap-2 rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-slate-200 hover:border-teal-400 hover:bg-teal-500/10"
              onClick={() => { setLayoutRequest(null); handleAutoLayout(layoutRequest.rootId, direction); }}>
              <Icon className="h-4 w-4" />{label}
            </button>)}
          </div>
        </div>)}
        <button type="button" className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600/30 px-3 py-2 text-sm text-teal-200 hover:bg-teal-600/50"
          onClick={() => { setLayoutRequest(null); handleAutoLayout(layoutRequest.rootId); }}>
          <Sparkles className="h-4 w-4" />Автоматично
        </button>
      </Modal>}
      {taskError && <p role="alert" className="absolute bottom-12 left-3 rounded-lg bg-[#263940] p-2 text-sm text-rose-300">{taskError}</p>}
      {visualCard && <NoteVisualDialog key={visualCard.id} card={visualCard}
        onSave={patch => onUpdateCard(visualCard.id, patch)} onClose={() => setVisualCardId(null)} />}
      <div className="graph-floating-bar absolute left-3 top-3 z-10 flex items-center gap-1 rounded-xl border p-1">
        <button type="button" aria-label="Додати задачу" title="Додати задачу" onClick={() => openNewTask(null)}
          className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-teal-300 hover:bg-[#39545a]">
          <ListPlus className="h-5 w-5" /><span className="sm:hidden">Задача</span><span className="hidden sm:inline">Додати задачу</span>
        </button>
        <button type="button" aria-label="Додати нотатку" title="Додати нотатку" onClick={() => onAddChild(null)}
          className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-teal-300 hover:bg-[#39545a]">
          <FilePlus2 className="h-5 w-5" /><span className="sm:hidden">Нотатка</span><span className="hidden sm:inline">Додати нотатку</span>
        </button>
      </div>
      <button
        type="button"
        onClick={() => setLayoutRequest({})}
        title="Автоматично вирівняти граф"
        className="graph-floating-bar absolute right-3 top-3 z-10 inline-flex h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-200 transition-colors hover:text-white"
      >
        <LayoutGrid className="h-5 w-5 text-indigo-400" />
        <span className="hidden sm:inline">Вирівняти</span>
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
