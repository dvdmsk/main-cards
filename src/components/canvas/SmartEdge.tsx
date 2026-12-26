import { memo, useContext, useEffect, useRef, useState } from 'react';
import { BaseEdge, type Edge, type EdgeProps } from '@xyflow/react';
import { EdgeNodesContext, EdgeSidesContext } from '../../contexts/EdgeNodesContext';
import { HoveredEdgeContext } from '../../contexts/HoveredEdgeContext';
import { connectionCurve, curvePath, type ConnectionCurve, type Point } from '../../lib/graphConnection';

export interface SmartEdgeData extends Record<string, unknown> {
  siblingIndex: number;
  siblingCount: number;
  isHighlighted?: boolean;
}

export type SmartEdgeType = Edge<SmartEdgeData, 'smart'>;

function interpolate(a: ConnectionCurve, b: ConnectionCurve, t: number): ConnectionCurve {
  const point = (x: Point, y: Point): Point => ({ x: x.x + (y.x - x.x) * t, y: x.y + (y.y - x.y) * t });
  return { start: point(a.start, b.start), end: point(a.end, b.end), c1: point(a.c1, b.c1), c2: point(a.c2, b.c2), sides: b.sides };
}

function useAnimatedCurve(curve: ConnectionCurve): ConnectionCurve {
  const [animCurve, setAnimCurve] = useState<ConnectionCurve | null>(null);
  const current = useRef(curve);
  const lastSide = useRef(curve.sides);
  const frame = useRef<number | null>(null);
  const target = useRef(curve);
  target.current = curve;

  useEffect(() => {
    const next = target.current;
    const changedSide = lastSide.current !== next.sides;
    lastSide.current = next.sides;
    const skipAnim =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      window.matchMedia('(pointer: coarse)').matches;
    if (changedSide && !skipAnim) {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      const from = current.current;
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / 190);
        const eased = 1 - Math.pow(1 - t, 3);
        const step = interpolate(from, target.current, eased);
        current.current = step;
        if (t < 1) {
          setAnimCurve(step);
          frame.current = requestAnimationFrame(tick);
        } else {
          frame.current = null;
          setAnimCurve(null);
        }
      };
      frame.current = requestAnimationFrame(tick);
    } else if (frame.current === null) {
      current.current = next;
    }
  }, [curve.sides, curve.start.x, curve.start.y, curve.end.x, curve.end.y, curve.c1.x, curve.c1.y, curve.c2.x, curve.c2.y]);

  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current); }, []);
  return animCurve ?? curve;
}

export const SmartEdge = memo(function SmartEdge({ id, source, target, sourceX, sourceY, targetX, targetY, style, markerEnd }: EdgeProps<SmartEdgeType>) {
  const nodes = useContext(EdgeNodesContext);
  const sides = useContext(EdgeSidesContext);
  const hovered = useContext(HoveredEdgeContext);
  const a = nodes.get(source);
  const b = nodes.get(target);
  const curve = a && b ? connectionCurve(a, b, sides.get(source)) : {
    start: { x: sourceX, y: sourceY }, end: { x: targetX, y: targetY },
    c1: { x: sourceX, y: sourceY + 50 }, c2: { x: targetX, y: targetY - 50 }, sides: 'fallback',
  };
  const animated = useAnimatedCurve(curve);
  const active = hovered?.edges.has(id) ?? false;
  return <BaseEdge id={id} path={curvePath(animated)} markerEnd={markerEnd} interactionWidth={24}
    style={{ ...style, strokeLinecap: 'round', strokeLinejoin: 'round', strokeWidth: active ? 3.5 : style?.strokeWidth ?? 2.2,
      filter: active ? 'drop-shadow(0 0 5px currentColor)' : undefined }} />;
});
