import type { PointerEvent } from 'react';
import { GripVertical } from 'lucide-react';

export function TodoOrderHandle({ onStart, onMove, onFinish }: {
  onStart: (event: PointerEvent<HTMLButtonElement>) => void;
  onMove: (event: PointerEvent<HTMLButtonElement>) => void;
  onFinish: (event: PointerEvent<HTMLButtonElement>, cancelled?: boolean) => void;
}) {
  return (
    <button type="button" aria-label="Перетягнути задачу" title="Перетягнути задачу"
      className="flex h-9 w-8 shrink-0 touch-none cursor-grab items-center justify-center rounded-lg text-slate-400 active:cursor-grabbing"
      onPointerDown={onStart} onPointerMove={onMove}
      onPointerUp={event => onFinish(event)} onPointerCancel={event => onFinish(event, true)}
      onLostPointerCapture={event => onFinish(event, true)}>
      <GripVertical className="h-5 w-5" />
    </button>
  );
}
