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
      panelClassName="w-full max-w-sm rounded-2xl border border-[#262d3d] bg-[#161b26] p-5 shadow-2xl"
    >
      <h3 className="text-sm font-semibold text-white">Видалити сторінку «{title}»?</h3>
      <p className="mt-1.5 text-xs text-slate-400">
        {childCount > 0
          ? `У цієї сторінки є ${childCount} дочірніх карточок. Видалення всіх зв’язків також видалить усі дочірні карточки. Цю дію неможливо скасувати.`
          : 'Карточку та її зв’язки буде видалено. Цю дію неможливо скасувати.'}
      </p>
      <div className="mt-4 flex flex-col gap-2">
        {childCount > 0 ? (
          <>
            <button
              type="button"
              onClick={() => onDelete('subtree')}
              className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-500"
            >
              Видалити карточку з усією гілкою
            </button>
            <button
              type="button"
              onClick={() => onDelete('reparent')}
              className="rounded-lg border border-[#262d3d] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-[#1f2635]"
            >
              Видалити лише цю, залишивши дочірні
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => onDelete('reparent')}
            className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-medium text-white hover:bg-rose-500"
          >
            Видалити
          </button>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-[#262d3d] px-3 py-2 text-xs text-slate-300 hover:bg-[#1f2635]"
        >
          Скасувати
        </button>
      </div>
    </Modal>
  );
}
