import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

interface Row { id: string; top: number; height: number }
interface Drag { rows: Row[]; from: number; to: number; startY: number; offset: number }

export function useTodoDrag(onMove: (from: string, to: string) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const current = useRef<Drag | null>(null);

  function start(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    const list = event.currentTarget.closest('[data-todo-list]');
    const row = event.currentTarget.closest<HTMLElement>('[data-todo-id]');
    if (!list || !row) return;
    const rows = Array.from(list.querySelectorAll<HTMLElement>('[data-todo-id]')).map(element => {
      const rect = element.getBoundingClientRect();
      return { id: element.dataset.todoId ?? '', top: rect.top, height: rect.height };
    });
    const from = rows.findIndex(item => item.id === row.dataset.todoId);
    if (from < 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    current.current = { rows, from, to: from, startY: event.clientY, offset: 0 };
    setDrag(current.current);
  }

  function move(event: ReactPointerEvent<HTMLButtonElement>) {
    const state = current.current;
    if (!state || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { rows, from } = state;
    const source = rows[from];
    const offset = Math.max(rows[0].top - source.top,
      Math.min(event.clientY - state.startY, rows[rows.length - 1].top + rows[rows.length - 1].height - source.top - source.height));
    const center = source.top + source.height / 2 + offset;
    let to = from;
    let distance = Infinity;
    rows.forEach((row, index) => {
      const next = Math.abs(center - row.top - row.height / 2);
      if (next < distance) { distance = next; to = index; }
    });
    current.current = { ...state, offset, to };
    setDrag(current.current);
  }

  function finish(event: ReactPointerEvent<HTMLButtonElement>, cancelled = false) {
    const state = current.current;
    if (!state) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    current.current = null;
    setDrag(null);
    if (!cancelled && state.from !== state.to) onMove(state.rows[state.from].id, state.rows[state.to].id);
  }

  function rowStyle(id: string) {
    if (!drag) return undefined;
    const index = drag.rows.findIndex(row => row.id === id);
    if (index < 0) return undefined;
    const source = drag.rows[drag.from];
    const gap = drag.rows.length > 1 ? Math.max(0, drag.rows[1].top - drag.rows[0].top - drag.rows[0].height) : 0;
    const offset = index === drag.from ? drag.offset
      : drag.from < drag.to && index > drag.from && index <= drag.to ? -(source.height + gap)
      : drag.from > drag.to && index >= drag.to && index < drag.from ? source.height + gap : 0;
    return {
      transform: `translateY(${offset}px)`,
      transition: index === drag.from ? 'none' : 'transform 160ms ease',
      position: 'relative' as const,
      zIndex: index === drag.from ? 10 : 1,
      boxShadow: index === drag.from ? '0 8px 24px #0006' : undefined,
    };
  }

  return { start, move, finish, rowStyle, draggingId: drag?.rows[drag.from].id };
}
