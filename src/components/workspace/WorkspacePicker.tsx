import { useCallback, useRef, useState } from 'react';
import { Check, ChevronDown, Layers, Pencil, Trash2, Users } from 'lucide-react';
import { useDismissable } from '../../hooks/useDismissable';
import type { Workspace } from '../../types/card';
import { ActionMenu } from '../ui/ActionMenu';

interface WorkspacePickerProps {
  workspaces: Workspace[];
  selectedId: string;
  onSelect: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onManageMembers: (id: string) => void;
}

export function WorkspacePicker({
  workspaces,
  selectedId,
  onSelect,
  onRename,
  onDelete,
  onManageMembers,
}: WorkspacePickerProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = workspaces.find((workspace) => workspace.id === selectedId) ?? workspaces[0];
  const ordered = selected ? [selected, ...workspaces.filter(workspace => workspace.id !== selected.id)] : workspaces;
  const close = useCallback(() => setOpen(false), []);

  useDismissable({
    open,
    onDismiss: close,
    containerRef: ref,
    ignoreSelector: '[data-action-menu]',
  });

  return (
    <div ref={ref} className="relative min-w-0 flex-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex h-10 w-full cursor-pointer items-center gap-1.5 rounded-lg border border-[#262d3d] bg-[#161b26] px-2 text-xs text-slate-200"
      >
        <Layers className="h-4 w-4 shrink-0 text-indigo-400" />
        <span className="flex-1 truncate text-left">{selected?.name ?? 'Простір'}</span>
        <ChevronDown className="h-4 w-4 shrink-0" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-40 mt-1 max-h-[55vh] w-[min(280px,85vw)] overflow-y-auto rounded-xl border border-[#343d50] bg-[#161b26] p-1.5 shadow-2xl">
          {ordered.map((workspace) => (
            <ActionMenu
              key={workspace.id}
              label="Дії з простором"
              className="flex cursor-pointer items-center rounded-lg hover:bg-[#222a39]"
              actions={[
                {
                  label: 'Спільний доступ',
                  icon: <Users className="h-4 w-4" />,
                  onSelect: () => {
                    setOpen(false);
                    onManageMembers(workspace.id);
                  },
                },
                {
                  label: 'Перейменувати',
                  icon: <Pencil className="h-4 w-4" />,
                  onSelect: () => {
                    setOpen(false);
                    onRename(workspace.id, workspace.name);
                  },
                },
                {
                  label: 'Видалити',
                  icon: <Trash2 className="h-4 w-4" />,
                  danger: true,
                  onSelect: () => {
                    setOpen(false);
                    onDelete(workspace.id);
                  },
                },
              ]}
            >
              <button
                type="button"
                onClick={() => {
                  onSelect(workspace.id);
                  setOpen(false);
                }}
                className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 px-2 py-2.5 text-left text-sm text-slate-200"
              >
                <span className="flex-1 truncate">{workspace.name}</span>
                {workspace.id === selected?.id && <Check className="h-4 w-4 text-indigo-400" />}
              </button>
            </ActionMenu>
          ))}
        </div>
      )}
    </div>
  );
}
