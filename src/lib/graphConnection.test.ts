import { describe, expect, it } from 'vitest';
import type { Node } from '@xyflow/react';
import { connectionCurve, curvePath, DEFAULT_NOTE_COLOR, noteColor, siblingConnectionSides } from './graphConnection';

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
  it('chooses the shorter facing anchors for differently sized tasks', () => {
    const parent = node('note', 0, 0);
    const task: Node = { id: 'task', type: 'graphTask', position: { x: 180, y: 240 },
      data: {}, measured: { width: 190, height: 70 } };
    expect(connectionCurve(parent, task).sides).toBe('bottom:top');
    const farAbove = { ...task, position: { x: 180, y: -600 } };
    expect(connectionCurve(parent, farAbove).sides).toBe('top:bottom');
  });
  it('keeps a vertical column connected to the side of its parent', () => {
    const parent = node('parent', 0, 600);
    const children = [0, 200, 400].map((y, i): Node => ({
      id: String(i), type: 'graphTask', position: { x: 360, y }, data: {},
      measured: { width: 190, height: 70 },
    }));
    const nodes = new Map([parent, ...children].map(n => [n.id, n]));
    const sides = siblingConnectionSides(nodes, children.map(n => ({ source: parent.id, target: n.id })));
    expect(sides.get(parent.id)).toBe('right');
    for (const child of children) expect(connectionCurve(parent, child, sides.get(parent.id)).sides).toBe('right:left');
  });
  it('uses vertical handles for a row above its parent', () => {
    const parent = node('parent', 300, 600);
    const children = [0, 300, 600].map((x, i) => node(String(i), x, 0));
    const nodes = new Map([parent, ...children].map(n => [n.id, n]));
    expect(siblingConnectionSides(nodes, children.map(n => ({ source: parent.id, target: n.id }))).get(parent.id)).toBe('top');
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
