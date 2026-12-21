import { useState } from 'react';
import { Modal } from '../ui/Modal';

interface RenameWorkspaceModalProps {
  initialName: string;
  onCancel: () => void;
  onSave: (name: string) => void;
}

export function RenameWorkspaceModal({
  initialName,
  onCancel,
  onSave,
}: RenameWorkspaceModalProps) {
  const [value, setValue] = useState(initialName);

  return (
    <Modal
      onClose={onCancel}
      ariaLabel="Перейменувати простір"
      zIndexClass="z-[110]"
      backdropClassName="bg-black/60 p-4"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (value.trim()) onSave(value);
        }}
      >
        <h2 className="mb-4 text-lg font-semibold text-white">Перейменувати простір</h2>
        <input
          autoFocus
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-label="Назва простору"
          className="w-full rounded-lg border border-[#343d50] bg-[#0f131b] px-3 py-2 text-white outline-indigo-500"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-3 py-2 text-sm text-slate-300"
          >
            Скасувати
          </button>
          <button
            type="submit"
            disabled={!value.trim()}
            className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white disabled:opacity-50"
          >
            Зберегти
          </button>
        </div>
      </form>
    </Modal>
  );
}
