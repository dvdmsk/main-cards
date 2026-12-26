import { MarkerType } from '@xyflow/react';
import type { MindCardNode } from '../components/canvas/MindCardNode';
import type { SmartEdgeType } from '../components/canvas/SmartEdge';
import type { CardItem } from '../types/card';
import { getAutoLayoutedElements } from './graphLayout';
import { sortCardsByOrder } from './tree';
import { noteColor } from './graphConnection';

interface BuildGraphHandlers {
  onAddChild: (parentId: string) => void;
  onAddTask?: (parentId: string) => void;
  onVisual?: (id: string) => void;
  onToggleTasks?: (id: string) => void;
  visibleTaskNotes?: Set<string>;
  taskCounts?: Map<string, number>;
  onSelectCard: (id: string) => void;
  onAlignBranch?: (id: string) => void;
}

/**
 * Transforms a flat list of cards into React Flow nodes and edges, applying Dagre auto-layout
 * for any cards without saved positions.
 */
export function buildGraphElements(
  cards: CardItem[],
  selectedCardId: string | null,
  handlers: BuildGraphHandlers,
): { nodes: MindCardNode[]; edges: SmartEdgeType[] } {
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
      onAddChild: handlers.onAddChild,
      onAddTask: handlers.onAddTask,
      onVisual: handlers.onVisual,
      onToggleTasks: handlers.onToggleTasks,
      showTasks: handlers.visibleTaskNotes?.has(card.id) ?? false,
      taskCount: handlers.taskCounts?.get(card.id) ?? 0,
      onSelectCard: handlers.onSelectCard,
      onAlignBranch: handlers.onAlignBranch,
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
    list.sort(sortCardsByOrder);
  }

  const rawEdges: SmartEdgeType[] = [];
  for (const [parentId, siblings] of childrenByParent.entries()) {
    siblings.forEach((c, idx) => {
      const isHighlighted = c.id === selectedCardId || parentId === selectedCardId;
      const strokeColor = noteColor(cards.find(card => card.id === parentId)?.graphColor);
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
          strokeWidth: isHighlighted ? 3 : 2.2, opacity: isHighlighted ? 1 : 0.8,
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
    return { nodes: mergedNodes, edges: auto.edges };
  }

  return { nodes: rawNodes, edges: rawEdges };
}
