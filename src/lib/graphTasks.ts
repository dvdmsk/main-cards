import type { Node, Edge } from '@xyflow/react';
import type { CardItem, CardPosition, TodoItem } from '../types/card';
import type { StandaloneTask } from '../hooks/useStandaloneTasks';

export interface GraphTask {
  nodeId: string;
  id: string;
  cardId?: string;
  noteId: string | null;
  item: TodoItem | StandaloneTask;
}

export function graphTaskId(id: string, cardId?: string): string {
  return 'task:' + encodeURIComponent(cardId ?? '') + ':' + encodeURIComponent(id);
}

export function graphTasks(cards: CardItem[], tasks: StandaloneTask[]): GraphTask[] {
  return [
    ...tasks.map(item => ({ nodeId: graphTaskId(item.id), id: item.id, noteId: item.noteId ?? null, item })),
    ...cards.flatMap(card => card.todos.map(item => ({
      nodeId: graphTaskId(item.id, card.id), id: item.id, cardId: card.id, noteId: card.id, item,
    }))),
  ];
}

export function taskGraphElements(tasks: GraphTask[], noteNodes: Node[]): { nodes: Node[]; edges: Edge[] } {
  const positions = new Map(noteNodes.map(node => [node.id, node.position]));
  const colors = new Map(noteNodes.map(node => [node.id, (node.data.card as CardItem | undefined)?.graphColor]));
  const counts = new Map<string, number>();
  const edges: Edge[] = [];
  const nodes = tasks.map((task, index): Node => {
    const parent = task.noteId ? positions.get(task.noteId) : undefined;
    const slot = counts.get(task.noteId ?? '') ?? 0;
    counts.set(task.noteId ?? '', slot + 1);
    const fallback: CardPosition = parent
      ? { x: parent.x + (slot % 3 - 1) * 210, y: parent.y + 200 + Math.floor(slot / 3) * 110 }
      : { x: -500 + (index % 3) * 200, y: Math.floor(index / 3) * 100 };
    const rawColor = parent ? colors.get(task.noteId!) : undefined;
    const parentColor = rawColor && /^#[0-9a-f]{6}$/i.test(rawColor) ? rawColor : undefined;
    if (parent) edges.push({ id: 'task-edge:' + task.nodeId, source: task.noteId!, target: task.nodeId, type: 'smart',
      style: { stroke: parentColor ?? 'var(--workspace-color, #5ddbc3)', strokeWidth: 2.2 } });
    return { id: task.nodeId, type: 'graphTask', position: task.item.graphPosition ?? fallback, data: { task, parentColor } };
  });
  return { nodes, edges };
}
