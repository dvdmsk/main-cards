import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  const popupRef = useRef<HTMLDivElement>(null);
  const [popupPosition, setPopupPosition] = useState<{ left: number; top: number; width: number; maxHeight: number } | null>(null);
  const selected = workspaces.find((workspace) => workspace.id === selectedId) ?? workspaces[0];
  const ordered = selected ? [selected, ...workspaces.filter(workspace => workspace.id !== selected.id)] : workspaces;
  const close = useCallback(() => setOpen(false), []);

  useDismissable({
    open,
    onDismiss: close,
    containerRef: ref,
    ignoreSelector: '[data-action-menu], [data-workspace-picker-popup]',
  });

  useLayoutEffect(() => {
    if (!open) { setPopupPosition(null); return; }
    const place = () => {
      const anchor = ref.current?.getBoundingClientRect();
      if (!anchor) return;
      const width = Math.min(Math.max(anchor.width, 220), 320, window.innerWidth - 16);
      const left = Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8));
      const top = Math.min(anchor.bottom + 4, window.innerHeight - 64);
      setPopupPosition({ left, top, width, maxHeight: Math.max(48, window.innerHeight - top - 8) });
    };
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && popupRef.current?.contains(event.target)) return;
      place();
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative min-w-0 flex-1">
      <div className="flex h-10 items-center gap-1 rounded-lg border border-[#39545a] bg-[#263940] px-1">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 px-1 text-xs text-slate-200"
        >
          <Layers className="h-4 w-4 shrink-0 text-indigo-400" />
          <span className="flex-1 truncate text-left">{selected?.name ?? 'Розділ'}</span>
          <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
        </button>
        {selected && <WorkspaceShareButton workspace={selected} onClick={() => {
          setOpen(false);
          onManageMembers(selected.id);
        }} />}
      </div>
      {open && popupPosition && createPortal(
        <div ref={popupRef} data-workspace-picker-popup style={popupPosition}
          className="animate-dropdown-in fixed z-[60] overflow-y-auto rounded-xl border border-[#4b636d] bg-[#263940] p-1.5 shadow-2xl">
          {ordered.map((workspace) => (
            <ActionMenu
              key={workspace.id}
              label="Дії з розділом"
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
                  label: 'Вийти з розділу', icon: <LogOut className="h-4 w-4" />,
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
        </div>, document.body
      )}
    </div>
  );
}
