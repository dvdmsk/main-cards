import { Modal } from '../ui/Modal';

interface EdgeDisconnectModalProps {
  sourceTitle: string;
  targetTitle: string;
  onCancel: () => void;
  onDisconnect: () => void;
  taskLink?: boolean;
}

export function EdgeDisconnectModal({
  sourceTitle,
  targetTitle,
  onCancel,
  onDisconnect,
  taskLink = false,
}: EdgeDisconnectModalProps) {
  return (
    <Modal
      onClose={onCancel}
      ariaLabel={taskLink ? 'Зв’язок задачі' : 'Зв’язок нотаток'}
      backdropClassName="bg-black/50 p-4"
    >
      <h2 className="text-lg font-semibold text-white">{taskLink ? 'Від’єднати задачу?' : 'Зв’язок нотаток'}</h2>
      <p className="my-3 break-words text-sm text-slate-300">
        {sourceTitle} → {targetTitle}
      </p>
      {taskLink && <p className="mb-3 text-sm text-slate-400">Задача залишиться в загальному списку разом із вкладеннями.</p>}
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
          {taskLink ? 'Від’єднати' : 'Видалити зв’язок'}
        </button>
      </div>
    </Modal>
  );
}
