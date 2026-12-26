import { describe, expect, it } from 'vitest';
import type { Edge, Node } from '@xyflow/react';
import { adaptiveGraphLayout, type LayoutDirection } from './adaptiveGraphLayout';

const node = (id: string, x = 0, y = 0): Node => ({
  id, type: 'mindCard', position: { x, y }, data: {}, measured: { width: 248, height: 156 },
});
const edge = (source: string, target: string): Edge => ({ id: source + '-' + target, source, target });

function expectNoOverlap(nodes: Node[], positions: Map<string, { x: number; y: number }>) {
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const a = positions.get(nodes[i].id)!, b = positions.get(nodes[j].id)!;
    const aw = nodes[i].measured!.width!, ah = nodes[i].measured!.height!;
    const bw = nodes[j].measured!.width!, bh = nodes[j].measured!.height!;
    expect(a.x + aw <= b.x || b.x + bw <= a.x || a.y + ah <= b.y || b.y + bh <= a.y).toBe(true);
  }
}

describe('adaptive graph layout', () => {
  it('packs a branching forest without overlapping measured nodes', () => {
    const nodes = Array.from({ length: 18 }, (_, i) => node(String(i)));
    const edges = Array.from({ length: 14 }, (_, i) => edge(String(Math.floor(i / 3)), String(i + 1)));
    const positions = adaptiveGraphLayout(nodes, edges);
    expect(positions.size).toBe(nodes.length);
    expectNoOverlap(nodes, positions);
    expect(adaptiveGraphLayout(nodes, edges)).toEqual(positions);
  });
  it('keeps the branch root fixed and leaves other nodes untouched', () => {
    const nodes = [node('a', 400, 200), node('b'), node('c'), node('outside', 700, 200)];
    const positions = adaptiveGraphLayout(nodes, [edge('a', 'b'), edge('b', 'c')], 'a');
    expect(positions.get('a')).toEqual({ x: 400, y: 200 });
    expect(positions.has('outside')).toBe(false);
    expect(positions.size).toBe(3);
    expectNoOverlap(nodes.slice(0, 3), positions);
  });
  it('keeps every generation on one axis, including uneven branches', () => {
    const nodes = Array.from({ length: 9 }, (_, i) => node(String(i)));
    const edges = [edge('0', '1'), edge('0', '2'), edge('0', '3'), edge('1', '4'),
      edge('1', '5'), edge('1', '6'), edge('3', '7'), edge('7', '8')];
    const positions = adaptiveGraphLayout(nodes, edges, '0');
    const root = positions.get('0')!;
    const first = positions.get('1')!;
    const vertical = first.y > root.y;
    for (const e of edges) {
      const a = positions.get(e.source)!, b = positions.get(e.target)!;
      if (vertical) expect(b.y).toBeGreaterThanOrEqual(a.y + 156 + 72);
      else expect(b.x).toBeGreaterThanOrEqual(a.x + 248 + 72);
    }
    expectNoOverlap(nodes, positions);
  });
  it('keeps two task siblings near their parent despite a wide note subtree', () => {
    const root = node('root', 500, 200);
    const note = node('note');
    const tasks: Node[] = ['task1', 'task2', ...Array.from({ length: 30 }, (_, i) => 'nested' + i)]
      .map(id => ({ id, type: 'graphTask', position: { x: 0, y: 0 }, data: {}, measured: { width: 190, height: 70 } }));
    const nodes = [root, note, ...tasks];
    const edges = [edge('root', 'note'), edge('root', 'task1'), edge('root', 'task2'),
      ...tasks.slice(2).map(task => edge('note', task.id))];
    const positions = adaptiveGraphLayout(nodes, edges, 'root');
    const anchor = positions.get('root')!;
    expect(anchor).toEqual(root.position);
    for (const id of ['task1', 'task2']) {
      const task = positions.get(id)!;
      expect(Math.hypot(task.x - anchor.x, task.y - anchor.y)).toBeLessThan(900);
    }
    expectNoOverlap(nodes, positions);
  });
  it.each(['left', 'right', 'up', 'down'] as LayoutDirection[])('lays out a branch toward %s', direction => {
    const nodes = [node('root', 400, 200), node('child'), node('grandchild'), node('sibling')];
    const edges = [edge('root', 'child'), edge('child', 'grandchild'), edge('root', 'sibling')];
    const positions = adaptiveGraphLayout(nodes, edges, 'root', direction);
    expect(positions.get('root')).toEqual(nodes[0].position);
    for (const e of edges) {
      const a = positions.get(e.source)!, b = positions.get(e.target)!;
      if (direction === 'left') expect(b.x + 248 + 72).toBeLessThanOrEqual(a.x);
      if (direction === 'right') expect(b.x).toBeGreaterThanOrEqual(a.x + 248 + 72);
      if (direction === 'up') expect(b.y + 156 + 72).toBeLessThanOrEqual(a.y);
      if (direction === 'down') expect(b.y).toBeGreaterThanOrEqual(a.y + 156 + 72);
    }
    expectNoOverlap(nodes, positions);
  });
  it('uses actual dimensions for large notes', () => {
    const a = node('a'), b = node('b');
    a.measured = { width: 400, height: 320 };
    const positions = adaptiveGraphLayout([a, b], [edge('a', 'b')]);
    expectNoOverlap([a, b], positions);
  });
});
