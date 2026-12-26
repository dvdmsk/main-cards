import type { Node } from '@xyflow/react';

export type Side = 'left' | 'right' | 'top' | 'bottom';
export interface Point { x: number; y: number }
export interface ConnectionCurve { start: Point; end: Point; c1: Point; c2: Point; sides: string }
export const DEFAULT_NOTE_COLOR = '#5ddbc3';

export function noteColor(value?: string | null): string {
  return value && /^#[0-9a-f]{6}$/i.test(value) ? value : DEFAULT_NOTE_COLOR;
}

const normal: Record<Side, Point> = {
  left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
  top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 },
};
const opposite: Record<Side, Side> = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' };

function box(node: Node) {
  const width = node.measured?.width ?? node.width ?? (node.type === 'graphTask' ? 190 : 248);
  const height = node.measured?.height ?? node.height ?? (node.type === 'graphTask' ? 70 : 156);
  return { x: node.position.x + width / 2, y: node.position.y + height / 2, width, height };
}

function anchor(b: ReturnType<typeof box>, side: Side): Point {
  return { x: b.x + normal[side].x * b.width / 2, y: b.y + normal[side].y * b.height / 2 };
}

export function connectionCurve(source: Node, target: Node, preferredSide?: Side): ConnectionCurve {
  const a = box(source), b = box(target);
  const dx = b.x - a.x, dy = b.y - a.y;
  // Compare the actual lengths between facing edge midpoints. Normalizing
  // center distances biases the choice when notes and tasks have different sizes.
  const horizontal: Side = dx >= 0 ? 'right' : 'left';
  const vertical: Side = dy >= 0 ? 'bottom' : 'top';
  const lengthSquared = (side: Side) => {
    const from = anchor(a, side), to = anchor(b, opposite[side]);
    return (to.x - from.x) ** 2 + (to.y - from.y) ** 2;
  };
  // Prefer horizontal on an exact tie so the choice is deterministic.
  const side = preferredSide ?? (lengthSquared(horizontal) <= lengthSquared(vertical) ? horizontal : vertical);
  const endSide = opposite[side];
  const start = anchor(a, side), end = anchor(b, endSide);
  // Tangents follow the attachment axis. Using total distance makes a
  // tall column with a small horizontal gap curl back into the nodes.
  const axisGap = Math.abs((end.x - start.x) * normal[side].x + (end.y - start.y) * normal[side].y);
  const distance = Math.min(180, axisGap * .5);
  return {
    start, end,
    c1: { x: start.x + normal[side].x * distance, y: start.y + normal[side].y * distance },
    c2: { x: end.x + normal[endSide].x * distance, y: end.y + normal[endSide].y * distance },
    sides: side + ':' + endSide,
  };
}

/** A row or column of siblings should share the same attachment axis.
 * Individual distances alone send distant siblings to a different side of
 * their parent, making the fan cross the parent and the other connections.
 */
export function siblingConnectionSides(nodes: ReadonlyMap<string, Node>, edges: readonly { source: string; target: string }[]): Map<string, Side> {
  const groups = new Map<string, Set<string>>();
  for (const edge of edges) {
    const children = groups.get(edge.source) ?? new Set<string>();
    if (nodes.has(edge.target)) children.add(edge.target);
    groups.set(edge.source, children);
  }
  const sides = new Map<string, Side>();
  for (const [id, children] of groups) {
    const parent = nodes.get(id);
    if (!parent || children.size < 2) continue;
    const boxes = [...children].map(child => box(nodes.get(child)!));
    const xs = boxes.map(b => b.x), ys = boxes.map(b => b.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const a = box(parent);
    // A vertical stack beside the parent uses left/right handles; a
    // horizontal row above or below uses top/bottom handles.
    if (maxY - minY > maxX - minX && (a.x < minX || a.x > maxX)) {
      sides.set(id, a.x < minX ? 'right' : 'left');
    } else if (maxX - minX > maxY - minY && (a.y < minY || a.y > maxY)) {
      sides.set(id, a.y < minY ? 'bottom' : 'top');
    }
  }
  return sides;
}

export function curvePath(curve: ConnectionCurve): string {
  const { start, c1, c2, end } = curve;
  return `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`;
}
