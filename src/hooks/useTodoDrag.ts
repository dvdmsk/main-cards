import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

interface Row {
  id: string;
  el: HTMLElement;
  top: number;
  height: number;
}

interface Drag {
  rows: Row[];
  from: number;
  to: number;
  startY: number;
  offset: number;
  gap: number;
}

export function useTodoDrag(onMove: (from: string, to: string) => void) {
  const [draggingId, setDraggingId] = useState<string | undefined>(undefined);
  const current = useRef<Drag | null>(null);
  const rafId = useRef<number | null>(null);

  function applyTransforms(state: Drag) {
    const { rows, from, to, offset, gap } = state;
    const source = rows[from];
    for (let i = 0; i < rows.length; i++) {
      const el = rows[i].el;
      if (i === from) {
        el.style.transform = `translate3d(0, ${offset}px, 0)`;
        el.style.transition = 'none';
        el.style.position = 'relative';
        el.style.zIndex = '10';
        el.style.boxShadow = '0 8px 24px #0006';
        el.style.willChange = 'transform';
      } else {
        const shift =
          from < to && i > from && i <= to
            ? -(source.height + gap)
            : from > to && i >= to && i < from
              ? source.height + gap
              : 0;
        el.style.transform = shift ? `translate3d(0, ${shift}px, 0)` : '';
        el.style.transition = 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)';
        el.style.position = 'relative';
        el.style.zIndex = '1';
        el.style.boxShadow = '';
      }
    }
  }

  function clearTransforms(rows: Row[]) {
    for (const row of rows) {
      row.el.style.transform = '';
      row.el.style.transition = '';
      row.el.style.position = '';
      row.el.style.zIndex = '';
      row.el.style.boxShadow = '';
      row.el.style.willChange = '';
    }
  }

  function start(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    const list = event.currentTarget.closest('[data-todo-list]');
    const row = event.currentTarget.closest<HTMLElement>('[data-todo-id]');
    if (!list || !row) return;
    const rows: Row[] = Array.from(list.querySelectorAll<HTMLElement>('[data-todo-id]')).map(
      (el) => {
        const rect = el.getBoundingClientRect();
        return { id: el.dataset.todoId ?? '', el, top: rect.top, height: rect.height };
      },
    );
    const from = rows.findIndex((item) => item.id === row.dataset.todoId);
    if (from < 0) return;
    const gap = rows.length > 1 ? Math.max(0, rows[1].top - rows[0].top - rows[0].height) : 0;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    current.current = { rows, from, to: from, startY: event.clientY, offset: 0, gap };
    applyTransforms(current.current);
    setDraggingId(rows[from].id);
  }

  function move(event: ReactPointerEvent<HTMLButtonElement>) {
    const state = current.current;
    if (!state || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { rows, from } = state;
    const source = rows[from];
    const offset = Math.max(
      rows[0].top - source.top,
      Math.min(
        event.clientY - state.startY,
        rows[rows.length - 1].top + rows[rows.length - 1].height - source.top - source.height,
      ),
    );
    const center = source.top + source.height / 2 + offset;
    let to = from;
    let distance = Infinity;
    for (let i = 0; i < rows.length; i++) {
      const next = Math.abs(center - rows[i].top - rows[i].height / 2);
      if (next < distance) {
        distance = next;
        to = i;
      }
    }
    state.offset = offset;
    state.to = to;

    if (rafId.current === null) {
      rafId.current = requestAnimationFrame(() => {
        rafId.current = null;
        if (current.current) applyTransforms(current.current);
      });
    }
  }

  function finish(event: ReactPointerEvent<HTMLButtonElement>, cancelled = false) {
    const state = current.current;
    if (!state) return;
    if (rafId.current !== null) {
      cancelAnimationFrame(rafId.current);
      rafId.current = null;
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    clearTransforms(state.rows);
    current.current = null;
    setDraggingId(undefined);
    if (!cancelled && state.from !== state.to) {
      onMove(state.rows[state.from].id, state.rows[state.to].id);
    }
  }

  function rowStyle(_id: string) {
    return undefined;
  }

  return { start, move, finish, rowStyle, draggingId };
}
