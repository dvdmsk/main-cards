import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Layers, Pencil, Trash2 } from 'lucide-react';
import type { Workspace } from '../types/card';
import { ActionMenu } from './ActionMenu';

interface WorkspacePickerProps {
  workspaces: Workspace[];
  selectedId: string;
  onSelect: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}

export function WorkspacePicker({ workspaces, selectedId, onSelect, onRename, onDelete }: WorkspacePickerProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = workspaces.find((workspace) => workspace.id === selectedId);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-action-menu]')) return;
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative min-w-0 flex-1">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex h-10 w-full items-center gap-1.5 rounded-lg border border-[#262d3d] bg-[#161b26] px-2 text-xs text-slate-200">
        <Layers className="h-4 w-4 shrink-0 text-indigo-400" />
        <span className="flex-1 truncate text-left">{selected?.name ?? 'Простір'}</span>
        <ChevronDown className="h-4 w-4 shrink-0" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-40 mt-1 max-h-[55vh] w-[min(280px,85vw)] overflow-y-auto rounded-xl border border-[#343d50] bg-[#161b26] p-1.5 shadow-2xl">
          {workspaces.map((workspace) => (
            <ActionMenu key={workspace.id} label="Дії з простором"
              className="flex items-center rounded-lg hover:bg-[#222a39]"
              actions={[
                { label: 'Перейменувати', icon: <Pencil className="h-4 w-4" />, onSelect: () => {
                  setOpen(false);
                  onRename(workspace.id, workspace.name);
                } },
                { label: 'Видалити', icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: () => {
                  setOpen(false);
                  onDelete(workspace.id);
                } },
              ]}>
              <button type="button" onClick={() => { onSelect(workspace.id); setOpen(false); }}
                className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2.5 text-left text-sm text-slate-200">
                <span className="flex-1 truncate">{workspace.name}</span>
                {workspace.id === selectedId && <Check className="h-4 w-4 text-indigo-400" />}
              </button>
            </ActionMenu>
          ))}
        </div>
      )}
    </div>
  );
}
