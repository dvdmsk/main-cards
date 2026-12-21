import { Modal } from '../ui/Modal';

interface DeleteConfirmModalProps {
  kind: 'card' | 'workspace';
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmModal({
  kind,
  deleting,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  return (
    <Modal
      onClose={onCancel}
      role="alertdialog"
      ariaLabel="Підтвердження видалення"
      zIndexClass="z-[110]"
    >
      <h2 className="text-lg font-semibold text-white">
        {kind === 'card' ? 'Видалити карточку?' : 'Видалити простір?'}
      </h2>
      <p className="mt-2 text-sm text-slate-400">
        {kind === 'card'
          ? 'Карточку та всі дочірні карточки буде видалено.'
          : 'Простір та всі його карточки буде видалено. Якщо це останній простір, буде створено новий порожній.'}{' '}
        Цю дію неможливо скасувати.
      </p>
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          disabled={deleting}
          onClick={onCancel}
          className="rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-[#262d3d]"
        >
          Скасувати
        </button>
        <button
          type="button"
          disabled={deleting}
          onClick={onConfirm}
          className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {deleting ? 'Видалення…' : 'Видалити'}
        </button>
      </div>
    </Modal>
  );
}
