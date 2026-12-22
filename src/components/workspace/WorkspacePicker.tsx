import { useCallback, useRef, useState } from 'react';
import { Check, ChevronDown, Layers, LogOut, Pencil, Trash2, Users } from 'lucide-react';
import { useDismissable } from '../../hooks/useDismissable';
import type { Workspace } from '../../types/card';
import { ActionMenu } from '../ui/ActionMenu';

interface WorkspacePickerProps {
  workspaces: Workspace[];
  selectedId: string;
  currentUserId: string | null;
  onLeave: (id: string) => void;
  onSelect: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onManageMembers: (id: string) => void;
}

function WorkspaceShareButton({ workspace, onClick }: { workspace: Workspace; onClick: () => void }) {
  const count = workspace.memberIds?.length ?? 0;
  const shared = count > 1;
  const label = `Спільний доступ до «${workspace.name}»${shared ? ` · учасників: ${count}` : ''}`;
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400 ${shared
        ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25'
        : 'bg-slate-500/10 text-slate-400 hover:bg-slate-500/20 hover:text-slate-200'}`}
    >
      <Users className="h-4 w-4" />
    </button>
  );
}

export function WorkspacePicker({
  workspaces,
  selectedId,
  currentUserId,
  onLeave,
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
      <div className="flex h-10 items-center gap-1 rounded-lg border border-[#262d3d] bg-[#161b26] px-1">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 px-1 text-xs text-slate-200"
        >
          <Layers className="h-4 w-4 shrink-0 text-indigo-400" />
          <span className="flex-1 truncate text-left">{selected?.name ?? 'Простір'}</span>
          <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
        </button>
        {selected && <WorkspaceShareButton workspace={selected} onClick={() => {
          setOpen(false);
          onManageMembers(selected.id);
        }} />}
      </div>
      {open && (
        <div className="animate-dropdown-in absolute left-0 top-full z-40 mt-1 max-h-[55vh] w-[min(280px,85vw)] overflow-y-auto rounded-xl border border-[#343d50] bg-[#161b26] p-1.5 shadow-2xl">
          {ordered.map((workspace) => (
            <ActionMenu
              key={workspace.id}
              label="Дії з простором"
              className="flex cursor-pointer items-center rounded-lg hover:bg-[#222a39]"
              actions={[
                {
                  label: 'Перейменувати',
                  icon: <Pencil className="h-4 w-4" />,
                  onSelect: () => {
                    setOpen(false);
                    onRename(workspace.id, workspace.name);
                  },
                },
                ...(workspace.userId === currentUserId || !currentUserId ? [{
                  label: 'Видалити', icon: <Trash2 className="h-4 w-4" />, danger: true,
                  onSelect: () => { setOpen(false); onDelete(workspace.id); },
                }] : [{
                  label: 'Вийти з простору', icon: <LogOut className="h-4 w-4" />,
                  onSelect: () => { setOpen(false); onLeave(workspace.id); },
                }]),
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
              <WorkspaceShareButton workspace={workspace} onClick={() => {
                setOpen(false);
                onManageMembers(workspace.id);
              }} />
            </ActionMenu>
          ))}
        </div>
      )}
    </div>
  );
}
