import type { Edge, Node } from '@xyflow/react';
import type { CardPosition } from '../types/card';

export type LayoutDirection = 'down' | 'up' | 'right' | 'left';
type Direction = LayoutDirection;
interface Rect { x: number; y: number; w: number; h: number }
interface TreeLayout { positions: Map<string, CardPosition>; bounds: Rect }
const SIBLING_GAP = 64;
const LEVEL_GAP = 96;
const TREE_GAP = 104;

function size(node: Node) {
  return {
    w: node.measured?.width ?? node.width ?? (node.type === 'graphTask' ? 190 : 248),
    h: node.measured?.height ?? node.height ?? (node.type === 'graphTask' ? 70 : 156),
  };
}
function intersects(a: Rect, b: Rect) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function move(tree: TreeLayout, dx: number, dy: number): TreeLayout {
  return {
    bounds: { ...tree.bounds, x: tree.bounds.x + dx, y: tree.bounds.y + dy },
    positions: new Map([...tree.positions].map(([id, p]) => [id, { x: p.x + dx, y: p.y + dy }])),
  };
}

/** Tidy, variable-size trees. Every parent precedes its children on the same axis. */
export function adaptiveGraphLayout(nodes: Node[], edges: Edge[], rootId?: string, direction?: LayoutDirection): Map<string, CardPosition> {
  const byId = new Map(nodes.map(node => [node.id, node]));
  const children = new Map<string, string[]>();
  const parent = new Map<string, string>();
  for (const edge of edges) {
    if (!byId.has(edge.source) || !byId.has(edge.target) || edge.source === edge.target || parent.has(edge.target)) continue;
    parent.set(edge.target, edge.source);
    children.set(edge.source, [...(children.get(edge.source) ?? []), edge.target]);
  }

  // Contours describe only the occupied cross-axis interval at each depth.
  // A wide grandchild group therefore does not push its parent's leaf siblings away.
  interface Shape {
    points: Map<string, { cross: number; depth: number }>;
    contour: { min: number; max: number }[];
  }
  function tree(root: string, direction: Direction): TreeLayout {
    const vertical = direction === 'down' || direction === 'up';
    const seen = new Set<string>();
    function shape(id: string): Shape {
      seen.add(id);
      const { w, h } = size(byId.get(id)!);
      const half = (vertical ? w : h) / 2;
      const placed: Shape['points'] = new Map();
      const contour: Shape['contour'] = [];
      const childCenters: number[] = [];
      for (const child of children.get(id) ?? []) {
        if (seen.has(child)) continue;
        const branch = shape(child);
        let offset = 0;
        // Separate siblings only at depths where both branches have nodes.
        for (let depth = 0; depth < Math.min(contour.length, branch.contour.length); depth++) {
          offset = Math.max(offset, contour[depth].max + SIBLING_GAP - branch.contour[depth].min);
        }
        childCenters.push(offset);
        for (const [key, point] of branch.points) placed.set(key, { cross: point.cross + offset, depth: point.depth + 1 });
        branch.contour.forEach((range, depth) => {
          const old = contour[depth];
          contour[depth] = old
            ? { min: Math.min(old.min, range.min + offset), max: Math.max(old.max, range.max + offset) }
            : { min: range.min + offset, max: range.max + offset };
        });
      }
      const center = childCenters.length ? (childCenters[0] + childCenters[childCenters.length - 1]) / 2 : 0;
      for (const [key, point] of placed) placed.set(key, { ...point, cross: point.cross - center });
      placed.set(id, { cross: 0, depth: 0 });
      return { points: placed, contour: [
        { min: -half, max: half }, ...contour.map(range => ({ min: range.min - center, max: range.max - center })),
      ] };
    }
    const layout = shape(root);
    const levelSizes: number[] = [];
    for (const [id, point] of layout.points) {
      const { w, h } = size(byId.get(id)!);
      levelSizes[point.depth] = Math.max(levelSizes[point.depth] ?? 0, vertical ? h : w);
    }
    const levels = [0];
    for (let i = 1; i < levelSizes.length; i++) levels.push(levels[i - 1] + levelSizes[i - 1] + LEVEL_GAP);
    const raw = new Map<string, CardPosition>();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [id, point] of layout.points) {
      const { w, h } = size(byId.get(id)!);
      const main = levels[point.depth];
      const p = vertical
        ? { x: point.cross - w / 2, y: direction === 'down' ? main : -main - h }
        : { x: direction === 'right' ? main : -main - w, y: point.cross - h / 2 };
      raw.set(id, p);
      minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + w); maxY = Math.max(maxY, p.y + h);
    }
    return {
      positions: new Map([...raw].map(([id, p]) => [id, { x: p.x - minX, y: p.y - minY }])),
      bounds: { x: 0, y: 0, w: maxX - minX, h: maxY - minY },
    };
  }

  if (rootId && byId.has(rootId)) {
    const root = byId.get(rootId)!;
    let best: TreeLayout | undefined, bestCost = Infinity;
    for (const axis of direction ? [direction] : ['down', 'right'] as const) {
      const candidate = tree(rootId, axis);
      const anchor = candidate.positions.get(rootId)!;
      const placed = move(candidate, root.position.x - anchor.x, root.position.y - anchor.y);
      let collisions = 0;
      for (const [id, p] of placed.positions) {
        if (id === rootId) continue;
        const box = { ...p, ...size(byId.get(id)!) };
        for (const outside of nodes) {
          if (!placed.positions.has(outside.id) && intersects(box, { ...outside.position, ...size(outside) })) collisions++;
        }
      }
      // Keep the vertical hierarchy unless the horizontal one avoids collisions.
      const cost = collisions * 1e12 + (axis === 'down' ? 0 : 1);
      if (cost < bestCost) { best = placed; bestCost = cost; }
    }
    return best!.positions;
  }

  const roots = nodes.filter(node => !parent.has(node.id)).map(node => node.id);
  const covered = new Set<string>();
  const rootIds: string[] = [];
  for (const id of [...roots, ...nodes.map(node => node.id)]) {
    if (covered.has(id)) continue;
    rootIds.push(id);
    for (const key of tree(id, 'down').positions.keys()) covered.add(key);
  }
  if (!rootIds.length) return new Map();
  let best: TreeLayout | undefined, bestCost = Infinity;
  for (const axis of direction ? [direction] : ['down', 'right'] as const) {
    const trees = rootIds.map(id => tree(id, axis));
    const area = trees.reduce((sum, t) => sum + (t.bounds.w + TREE_GAP) * (t.bounds.h + TREE_GAP), 0);
    const maxWidth = Math.max(...trees.map(t => t.bounds.w));
    for (const factor of [1, 1.4, 1.8, 2.4]) {
      const width = Math.max(maxWidth, Math.sqrt(area) * factor);
      let x = 0, y = 0, rowHeight = 0, usedWidth = 0;
      const positions = new Map<string, CardPosition>();
      for (const t of trees) {
        if (x && x + t.bounds.w > width) { x = 0; y += rowHeight + TREE_GAP; rowHeight = 0; }
        const placed = move(t, x, y);
        for (const [id, p] of placed.positions) positions.set(id, p);
        usedWidth = Math.max(usedWidth, x + t.bounds.w);
        x += t.bounds.w + TREE_GAP;
        rowHeight = Math.max(rowHeight, t.bounds.h);
      }
      const height = y + rowHeight;
      const cost = usedWidth * height + .18 * (usedWidth - 1.4 * height) ** 2 + (axis !== 'down' ? 10000 : 0);
      if (cost < bestCost) {
        bestCost = cost;
        best = { positions, bounds: { x: 0, y: 0, w: usedWidth, h: height } };
      }
    }
  }
  return best!.positions;
}
