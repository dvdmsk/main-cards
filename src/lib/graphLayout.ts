import dagre from 'dagre';
import type { Edge, Node } from '@xyflow/react';

export const NODE_WIDTH = 248;
export const NODE_HEIGHT = 112;

export function getAutoLayoutedElements<
  TNode extends Node,
  TEdge extends Edge = Edge,
>(
  nodes: TNode[],
  edges: TEdge[],
  direction: 'TB' | 'LR' = 'TB',
): { nodes: TNode[]; edges: TEdge[] } {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({
    rankdir: direction,
    nodesep: direction === 'TB' ? 38 : 30,
    ranksep: direction === 'TB' ? 76 : 90,
  });

  for (const node of nodes) {
    dagreGraph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  for (const edge of edges) {
    dagreGraph.setEdge(edge.source, edge.target);
  }

  dagre.layout(dagreGraph);

  const layoutedNodes = nodes.map((node) => {
    const pos = dagreGraph.node(node.id);
    return {
      ...node,
      position: {
        x: pos.x - NODE_WIDTH / 2,
        y: pos.y - NODE_HEIGHT / 2,
      },
    };
  });

  return { nodes: layoutedNodes, edges };
}
