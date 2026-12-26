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
  type Node,
  type Edge,
  type OnConnectEnd,
  type OnNodeDrag,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { FilePlus2, ListPlus, LayoutGrid, Plus } from 'lucide-react';
import { HoveredEdgeContext } from '../../contexts/HoveredEdgeContext';
import { EdgeNodesContext } from '../../contexts/EdgeNodesContext';
import { buildGraphElements } from '../../lib/graphBuilder';
import { isValidCardConnection } from '../../lib/tree';
import type { CardItem, CardPosition } from '../../types/card';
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
import { OptionPicker } from '../ui/OptionPicker';
import { NoteVisualDialog } from './NoteVisual';
import { StyledCheckbox } from '../ui/StyledCheckbox';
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
  onResetLayout: () => void;
  onDeleteCard: (id: string) => void;
  onConnectCards: (parentId: string, childId: string) => void;
  onDisconnectCards: (parentId: string, childId: string) => void;
}

function CanvasGraphInner({
  cards, tasks, taskError, onSaveTask, onUpdateCard, onAddTask, onDetachTask, onDeleteTask, onError,
  selectedCardId,
  onSelectCard,
  onAddChild,
  onMoveNode,
  onResetLayout,
  onDeleteCard,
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
  const [deleting, setDeleting] = useState(false);
  const { fitView } = useReactFlow();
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
      onAddChild, onSelectCard, onDeleteCard, onAddTask: openNewTask, onVisual: setVisualCardId,
      onToggleTasks: toggleNoteTasks, visibleTaskNotes, taskCounts,
    });
    const taskElements = taskGraphElements(visibleTasks, notes.nodes);
    return {
      nodes: [...notes.nodes, ...taskElements.nodes] as Node[],
      edges: [...notes.edges, ...taskElements.edges] as Edge[],
    };
  }, [cards, selectedCardId, onAddChild, onSelectCard, onDeleteCard, openNewTask, visibleTasks, visibleTaskNotes, taskCounts, toggleNoteTasks]);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialEdges);
  const highlight = useMemo(() => {
    if (!hoveredNode && !hoveredEdge) return null;
    const nodeIds = new Set<string>(hoveredNode ? [hoveredNode] : []);
    const edgeIds = new Set<string>();
    let color = hoveredEdge?.color;
    for (const edge of edges) {
      const matches = hoveredNode
        ? edge.source === hoveredNode || edge.target === hoveredNode
        : edge.source === hoveredEdge?.source && edge.target === hoveredEdge?.target;
      if (!matches) continue;
      edgeIds.add(edge.id);
      nodeIds.add(edge.source);
      nodeIds.add(edge.target);
      if (!color && typeof edge.style?.stroke === 'string') color = edge.style.stroke;
    }
    return { nodes: nodeIds, edges: edgeIds, color };
  }, [hoveredNode, hoveredEdge, edges]);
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

  const handleAutoLayout = useCallback(() => {
    onResetLayout();
    setTimeout(() => {
      fitView({ padding: 0.2, duration: 300 });
    }, 60);
  }, [fitView, onResetLayout]);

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
        <HoveredEdgeContext.Provider value={highlight}>
        <EdgeNodesContext.Provider value={nodes}>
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
            onNodeMouseEnter={(_event, node) => setHoveredNode(node.id)}
            onNodeMouseLeave={() => setHoveredNode(null)}
            onNodeClick={handleNodeClick}
            onEdgeMouseEnter={(_event, edge) => setHoveredEdge({ source: edge.source, target: edge.target, color: typeof edge.style?.stroke === 'string' ? edge.style.stroke : undefined })}
            onEdgeMouseLeave={() => setHoveredEdge(null)}
            onEdgeClick={(_event, edge) => setSelectedEdge({ source: edge.source, target: edge.target })}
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
        </HoveredEdgeContext.Provider>
      </ActionMenu>

      {selectedEdge && (
        <EdgeDisconnectModal
          taskLink={graphTaskList.some(task => task.nodeId === selectedEdge.target)}
          sourceTitle={cards.find(card => card.id === selectedEdge.source)?.title ?? ''}
          targetTitle={graphTaskList.find(task => task.nodeId === selectedEdge.target)?.item.text
            ?? cards.find(card => card.id === selectedEdge.target)?.title ?? ''}
          onCancel={() => setSelectedEdge(null)}
          onDisconnect={() => {
            const task = graphTaskList.find(item => item.nodeId === selectedEdge.target);
            if (task && !task.cardId) safely(saveGraphTask(task, { noteId: null }));
            else if (task?.cardId) {
              const card = cards.find(item => item.id === task.cardId);
              if (card) safely(onDetachTask(card, task.id));
            }
            else onDisconnectCards(selectedEdge.source, selectedEdge.target);
            setSelectedEdge(null);
          }}
        />
      )}
      {taskEditor && <Modal accentColor={cards.find(card => card.id === taskEditor.noteId)?.graphColor} ariaLabel="Задача графа" onClose={() => { if (!confirmDelete && !deleting) setTaskEditor(null); }} zIndexClass="z-[110]">
        <h2 className="mb-3 text-lg font-semibold text-white">{taskEditor.task ? 'Деталі задачі' : 'Нова задача'}</h2>
        <form onSubmit={event => {
          event.preventDefault();
          if (!taskEditor.text.trim()) return;
          const editor = taskEditor;
          const save = async () => {
            if (editor.task) {
              const item = setTaskCompletion(editor.task.item, editor.completed, null);
              const patch: Record<string, unknown> = { ...item, text: editor.text.trim() };
              if (!editor.task.cardId) patch.noteId = editor.noteId;
              await saveGraphTask(editor.task, patch);
            } else if (editor.noteId) {
              const card = cards.find(item => item.id === editor.noteId);
              if (!card) throw new Error('Нотатку не знайдено.');
              await onUpdateCard(card.id, { todos: [...card.todos, { id: createId(), text: editor.text.trim(), isCompleted: false, createdAt: new Date().toISOString() }] });
              setNoteVisibility(previous => {
                const next = { ...previous, [card.id]: true };
                writeJsonStorage('mindcards_graph_visible_notes_v2', next);
                return next;
              });
            } else {
              await onAddTask(editor.text.trim());
            }
          };
          void save().then(() => setTaskEditor(null)).catch(() => onError('Не вдалося зберегти задачу.'));
        }}>
          <textarea value={taskEditor.text} onChange={event => setTaskEditor({ ...taskEditor, text: event.target.value })}
            aria-label="Текст задачі" className="mb-3 w-full rounded-lg bg-[#1b2b33] p-3 text-white" />
          {(!taskEditor.task || !taskEditor.task.cardId) && <OptionPicker label="Нотатка" className="mb-3 w-full"
            value={taskEditor.noteId ?? ''} onChange={value => setTaskEditor({ ...taskEditor, noteId: value || null })}
            options={[{ value: '', label: 'Без нотатки' }, ...cards.map(card => ({ value: card.id, label: card.title }))]} />}
          {taskEditor.task && <div className="mb-3">
            <StyledCheckbox checked={taskEditor.completed} onChange={completed => setTaskEditor({ ...taskEditor, completed })}>Виконано</StyledCheckbox>
          </div>}
          <div className="flex items-center justify-between gap-3">
            {taskEditor.task && <button type="button" onClick={() => setConfirmDelete(true)}
              className="rounded-lg border border-rose-500/40 px-3 py-2 text-sm text-rose-300 hover:bg-rose-500/15">Видалити</button>}
            <button disabled={!taskEditor.text.trim()} className="ml-auto rounded-lg bg-teal-700 px-4 py-2 text-sm text-white disabled:opacity-50">Зберегти</button>
          </div>
        </form>
      </Modal>}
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

      {taskError && <p role="alert" className="absolute bottom-12 left-3 rounded-lg bg-[#263940] p-2 text-sm text-rose-300">{taskError}</p>}
      {visualCard && <NoteVisualDialog key={visualCard.id} card={visualCard}
        onSave={patch => onUpdateCard(visualCard.id, patch)} onClose={() => setVisualCardId(null)} />}
      <div className="absolute left-3 top-3 z-10 flex items-center gap-1 rounded-xl border border-[#39545a] bg-[#263940] p-1">
        <button type="button" aria-label="Додати задачу" title="Додати задачу" onClick={() => openNewTask(null)}
          className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-teal-300 hover:bg-[#39545a]">
          <ListPlus className="h-5 w-5" /><span className="sm:hidden">Задача</span><span className="hidden sm:inline">Додати задачу</span>
        </button>
        <button type="button" aria-label="Додати нотатку" title="Додати нотатку" onClick={() => onAddChild(null)}
          className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-teal-300 hover:bg-[#39545a]">
          <FilePlus2 className="h-5 w-5" /><span className="sm:hidden">Нотатка</span><span className="hidden sm:inline">Додати нотатку</span>
        </button>
      </div>
      <button
        type="button"
        onClick={handleAutoLayout}
        title="Автоматично вирівняти граф"
        className="absolute right-3 top-3 z-10 inline-flex h-11 items-center gap-2 rounded-xl border border-[#39545a] bg-[#263940] px-3 text-sm font-semibold text-slate-300 transition-colors hover:border-indigo-500/50 hover:text-white"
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
