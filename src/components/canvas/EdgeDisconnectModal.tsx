import { Modal } from '../ui/Modal';

interface EdgeDisconnectModalProps {
  sourceTitle: string;
  targetTitle: string;
  onCancel: () => void;
  onDisconnect: () => void;
}

export function EdgeDisconnectModal({
  sourceTitle,
  targetTitle,
  onCancel,
  onDisconnect,
}: EdgeDisconnectModalProps) {
  return (
    <Modal
      onClose={onCancel}
      ariaLabel="Зв’язок карточок"
      backdropClassName="bg-black/50 p-4"
    >
      <h2 className="text-lg font-semibold text-white">Зв’язок карточок</h2>
      <p className="my-3 break-words text-sm text-slate-300">
        {sourceTitle} → {targetTitle}
      </p>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-3 py-2 text-sm text-slate-300"
        >
          Скасувати
        </button>
        <button
          type="button"
          onClick={onDisconnect}
          className="rounded-lg bg-rose-600 px-3 py-2 text-sm text-white"
        >
          Видалити зв’язок
        </button>
      </div>
    </Modal>
  );
}
