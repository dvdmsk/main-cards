import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';

export function ClearConfirmModal({ title, description, onCancel, onConfirm }: {
  title: string;
  description: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    return () => previous?.focus();
  }, []);
  return createPortal(
    <div className="fixed inset-0 z-[140] flex items-center justify-center bg-black/70 p-4"
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'Escape') { event.preventDefault(); onCancel(); }
      }}
      onClick={event => { event.stopPropagation(); if (event.target === event.currentTarget) onCancel(); }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="clear-title" aria-describedby="clear-description"
        className="w-full max-w-sm rounded-2xl border border-[#343d50] bg-[#161b26] p-5 text-slate-100 shadow-2xl">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-300">
          <Trash2 className="h-5 w-5" />
        </div>
        <h2 id="clear-title" className="text-lg font-semibold">{title}</h2>
        <p id="clear-description" className="mt-2 text-sm text-slate-400">{description}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button ref={cancelRef} type="button" onClick={onCancel}
            className="rounded-lg border border-[#343d50] px-3 py-2 text-sm text-slate-200 hover:bg-[#262d3d]">Скасувати</button>
          <button type="button" onClick={onConfirm}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500">Очистити</button>
        </div>
      </div>
    </div>, document.body);
}
