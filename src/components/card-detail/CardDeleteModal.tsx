import { Modal } from '../ui/Modal';

interface CardDeleteModalProps {
  title: string;
  childCount: number;
  onDelete: (mode: 'subtree' | 'reparent') => void;
  onCancel: () => void;
}

export function CardDeleteModal({
  title,
  childCount,
  onDelete,
  onCancel,
}: CardDeleteModalProps) {
  return (
    <Modal
      onClose={onCancel}
      role="alertdialog"
      ariaLabel={`Видалити сторінку ${title}`}
      panelClassName="w-full max-w-sm rounded-2xl border border-[#39545a] bg-[#263940] p-5 shadow-2xl"
    >
      <h3 className="text-sm font-semibold text-white">Видалити сторінку «{title}»?</h3>
      <p className="mt-1.5 text-xs text-slate-400">
        {childCount > 0
          ? `У цієї сторінки є ${childCount} дочірніх нотаток. Видалення всіх зв’язків також видалить усі дочірні нотатки. Цю дію неможливо скасувати.`
          : 'Нотатку та її зв’язки буде видалено. Цю дію неможливо скасувати.'}
      </p>
      {childCount > 0 ? (
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onDelete('subtree')}
            className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-500"
          >
            Видалити нотатку з усією гілкою
          </button>
          <button
            type="button"
            onClick={() => onDelete('reparent')}
            className="rounded-lg border border-[#39545a] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-[#304650]"
          >
            Видалити лише цю, залишивши дочірні
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#39545a] px-3 py-2 text-xs text-slate-300 hover:bg-[#304650]"
          >
            Скасувати
          </button>
        </div>
      ) : (
        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#39545a] px-4 py-2 text-xs font-medium text-slate-300 hover:bg-[#304650]"
          >
            Скасувати
          </button>
          <button
            type="button"
            onClick={() => onDelete('reparent')}
            className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
          >
            Видалити
          </button>
        </div>
      )}
    </Modal>
  );
}
