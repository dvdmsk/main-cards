import { useState } from 'react';
import { FolderPlus, X } from 'lucide-react';
import { Modal } from '../ui/Modal';

export function CreateWorkspaceModal({ onCancel, onCreate }: {
  onCancel: () => void;
  onCreate: (name: string) => void;
}) {
  const [name, setName] = useState('');
  return (
    <Modal onClose={onCancel} ariaLabel="Створити простір" zIndexClass="z-[110]"
      backdropClassName="bg-black/60 p-4"
      panelClassName="w-full max-w-md rounded-2xl border border-[#343d50] bg-[#161b26] p-5 shadow-2xl">
      <form onSubmit={event => {
        event.preventDefault();
        if (name.trim()) onCreate(name.trim());
      }}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <FolderPlus className="h-5 w-5 text-indigo-400" /> Новий простір
          </h2>
          <button type="button" onClick={onCancel} aria-label="Закрити"
            className="rounded-lg p-2 text-slate-400 hover:bg-[#262d3d] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <label className="mb-1.5 block text-sm text-slate-300" htmlFor="new-workspace-name">Назва простору</label>
        <input id="new-workspace-name" autoFocus value={name} onChange={event => setName(event.target.value)}
          placeholder="Наприклад, Спільні плани"
          className="min-h-11 w-full rounded-xl border border-[#343d50] bg-[#0f131b] px-3 text-base text-slate-100 outline-none placeholder:text-slate-500 focus:border-indigo-400" />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel}
            className="min-h-10 rounded-lg px-3 text-sm font-medium text-slate-300 hover:bg-[#262d3d]">Скасувати</button>
          <button type="submit" disabled={!name.trim()}
            className="min-h-10 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-[#262d3d] disabled:text-slate-500">
            Створити
          </button>
        </div>
      </form>
    </Modal>
  );
}
