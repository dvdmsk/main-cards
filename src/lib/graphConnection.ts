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

export function connectionCurve(source: Node, target: Node): ConnectionCurve {
  const a = box(source), b = box(target);
  const dx = b.x - a.x, dy = b.y - a.y;
  const side: Side = Math.abs(dx) / ((a.width + b.width) / 2) > Math.abs(dy) / ((a.height + b.height) / 2)
    ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'bottom' : 'top');
  const endSide = opposite[side];
  const start = anchor(a, side), end = anchor(b, endSide);
  const distance = Math.max(30, Math.min(180, Math.hypot(end.x - start.x, end.y - start.y) * .45));
  return {
    start, end,
    c1: { x: start.x + normal[side].x * distance, y: start.y + normal[side].y * distance },
    c2: { x: end.x + normal[endSide].x * distance, y: end.y + normal[endSide].y * distance },
    sides: side + ':' + endSide,
  };
}

export function curvePath(curve: ConnectionCurve): string {
  const { start, c1, c2, end } = curve;
  return `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`;
}
