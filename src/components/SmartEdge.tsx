import { memo, useContext } from 'react';
import {
  BaseEdge,
  type Edge,
  type EdgeProps,
  type Node,
} from '@xyflow/react';
import { EdgeNodesContext } from './EdgeNodesContext';
import { NODE_HEIGHT, NODE_WIDTH } from '../lib/graphLayout';



export interface SmartEdgeData extends Record<string, unknown> {
  siblingIndex: number;
  siblingCount: number;
  isHighlighted?: boolean;
}

export type SmartEdgeType = Edge<SmartEdgeData, 'smart'>;

interface Rect {
  id: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
  cx: number;
  cy: number;
}

function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: Rect,
): boolean {
  // Fast bounding-box reject
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  if (maxX < r.left || minX > r.right || maxY < r.top || minY > r.bottom) {
    return false;
  }

  // Sample 7 points along the line segment (fast & accurate enough for smooth curves)
  for (let i = 1; i <= 7; i++) {
    const t = i / 8;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    if (px >= r.left && px <= r.right && py >= r.top && py <= r.bottom) {
      return true;
    }
  }
  return false;
}

function getNodeRect(node: Node): Rect {
  const width = node.measured?.width ?? NODE_WIDTH;
  const height = node.measured?.height ?? NODE_HEIGHT;
  const pad = 18;
  const left = node.position.x - pad;
  const top = node.position.y - pad;
  const right = node.position.x + width + pad;
  const bottom = node.position.y + height + pad;
  return {
    id: node.id,
    left,
    right,
    top,
    bottom,
    cx: (left + right) / 2,
    cy: (top + bottom) / 2,
  };
}

export const SmartEdge = memo(function SmartEdge({
  id,
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  data,
  style,
  markerEnd,
}: EdgeProps<SmartEdgeType>) {
  const allNodes = useContext(EdgeNodesContext);

  const siblingIndex = data?.siblingIndex ?? 0;
  const siblingCount = data?.siblingCount ?? 1;

  // Spread sibling edges slightly at exit & along curve so they never stack on top of each other
  const centeredSlot = siblingIndex - (siblingCount - 1) / 2;
  const exitOffset = Math.max(-36, Math.min(36, centeredSlot * 16));
  const startX = sourceX + exitOffset;
  const startY = sourceY;

  const dx = targetX - startX;
  const dy = targetY - startY;

  // Find any intermediate nodes blocking the path
  const obstacles: Rect[] = [];
  // Skip obstacle routing on large graphs to keep switching responsive.
  for (const node of allNodes.length <= 100 ? allNodes : []) {
    if (node.id === source || node.id === target) continue;
    const rect = getNodeRect(node);
    if (segmentIntersectsRect(startX, startY, targetX, targetY, rect)) {
      obstacles.push(rect);
    }
  }

  let path: string;

  if (obstacles.length > 0) {
    // Route smoothly around the blocking node(s) on whichever side is closer/clearer
    const minLeft = Math.min(...obstacles.map((o) => o.left));
    const maxRight = Math.max(...obstacles.map((o) => o.right));
    const avgMidX = (startX + targetX) / 2;
    const distLeft = Math.abs(avgMidX - minLeft);
    const distRight = Math.abs(maxRight - avgMidX);

    const laneSeparation = centeredSlot * 18;
    const detourX =
      distLeft <= distRight
        ? minLeft - 42 - Math.abs(laneSeparation)
        : maxRight + 42 + Math.abs(laneSeparation);

    const c1y = startY + Math.max(55, Math.abs(dy) * 0.35);
    const c2y = targetY - Math.max(55, Math.abs(dy) * 0.35);

    path = `M ${startX} ${startY} C ${detourX} ${c1y}, ${detourX} ${c2y}, ${targetX} ${targetY}`;
  } else if (dy < 24) {
    // Target is dragged above or level with source -> smooth rounded wrap-around S-curve
    const side = dx >= 0 ? 1 : -1;
    const swing = Math.max(120, Math.abs(dx) * 0.45) + Math.abs(centeredSlot) * 20;
    const c1x = startX + side * swing;
    const c1y = startY + 75;
    const c2x = targetX - side * swing;
    const c2y = targetY - 75;
    path = `M ${startX} ${startY} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${targetX} ${targetY}`;
  } else {
    // Standard smooth organic cubic Bézier with gentle sibling lane separation
    const tension = Math.max(48, Math.min(140, Math.abs(dy) * 0.48));
    const curveBias = centeredSlot * 14;
    const c1x = startX + curveBias;
    const c1y = startY + tension;
    const c2x = targetX - curveBias * 0.4;
    const c2y = targetY - tension;
    path = `M ${startX} ${startY} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${targetX} ${targetY}`;
  }

  return (
    <BaseEdge
      id={id}
      path={path}
      markerEnd={markerEnd}
      interactionWidth={32}
      style={{
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        ...style,
      }}
    />
  );
});
