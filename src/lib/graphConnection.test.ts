import { describe, expect, it } from 'vitest';
import type { Node } from '@xyflow/react';
import { connectionCurve, curvePath, DEFAULT_NOTE_COLOR, noteColor } from './graphConnection';

const node = (id: string, x: number, y: number): Node => ({
  id, type: 'mindCard', position: { x, y }, data: {}, measured: { width: 248, height: 156 },
});

describe('graph connections', () => {
  it('switches sides as nodes move horizontally and vertically', () => {
    const parent = node('a', 0, 0);
    expect(connectionCurve(parent, node('b', 500, 0)).sides).toBe('right:left');
    expect(connectionCurve(parent, node('b', -500, 0)).sides).toBe('left:right');
    expect(connectionCurve(parent, node('b', 0, 400)).sides).toBe('bottom:top');
    expect(connectionCurve(parent, node('b', 0, -400)).sides).toBe('top:bottom');
  });
  it('uses a curved path with aligned endpoints for aligned nodes', () => {
    const curve = connectionCurve(node('a', 0, 0), node('b', 500, 0));
    expect(curve.start).toEqual({ x: 248, y: 78 });
    expect(curve.end).toEqual({ x: 500, y: 78 });
    expect(curvePath(curve)).toContain(' C ');
  });
  it('accepts only hex colors', () => {
    expect(noteColor('#60a5fa')).toBe('#60a5fa');
    expect(noteColor('invalid')).toBe(DEFAULT_NOTE_COLOR);
  });
});
