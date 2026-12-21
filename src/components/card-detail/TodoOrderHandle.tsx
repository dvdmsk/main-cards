import { useRef } from 'react';
import { GripVertical } from 'lucide-react';

export function TodoOrderHandle({ id, onMove, onTarget }: {
  id: string;
  onMove: (from: string, to: string) => void;
  onTarget: (id: string | null) => void;
}) {
  const target = useRef(id);
  return (
    <button type="button" aria-label="Перетягнути задачу" title="Перетягнути задачу"
      className="flex h-9 w-8 shrink-0 touch-none cursor-grab items-center justify-center rounded-lg text-slate-400 active:cursor-grabbing"
      onPointerDown={event => {
        if (event.button !== 0) return;
        target.current = id;
        event.currentTarget.setPointerCapture(event.pointerId);
        onTarget(id);
      }}
      onPointerMove={event => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const row = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-todo-id]');
        if (row?.dataset.todoId) { target.current = row.dataset.todoId; onTarget(target.current); }
      }}
      onPointerUp={event => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        event.currentTarget.releasePointerCapture(event.pointerId);
        onMove(id, target.current);
        onTarget(null);
      }}
      onPointerCancel={() => onTarget(null)}>
      <GripVertical className="h-5 w-5" />
    </button>
  );
}
