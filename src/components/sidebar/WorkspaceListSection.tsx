import { useState } from 'react';
import { FolderPlus, Layers, Pencil, Trash2, Users } from 'lucide-react';
import type { Workspace } from '../../types/card';
import { ActionMenu } from '../ui/ActionMenu';

interface WorkspaceListSectionProps {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  countByWorkspace: Map<string, number>;
  onSelectWorkspace: (workspaceId: string) => void;
  onAddWorkspace: (name: string) => void;
  onRenameWorkspace: (workspaceId: string, name: string) => void;
  onDeleteWorkspace: (workspaceId: string) => void;
  onManageMembers: (workspaceId: string) => void;
}

export function WorkspaceListSection({
  workspaces,
  activeWorkspaceId,
  countByWorkspace,
  onSelectWorkspace,
  onAddWorkspace,
  onRenameWorkspace,
  onDeleteWorkspace,
  onManageMembers,
}: WorkspaceListSectionProps) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddWorkspace(trimmed);
    setNewName('');
    setAdding(false);
  };

  return (
    <div className="border-b border-[#262d3d] px-2.5 py-2.5">
      <div className="mb-1.5 flex items-center justify-between px-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Простори / Полотна
        </span>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          title="Створити новий простір"
          className="flex h-5 w-5 items-center justify-center rounded text-slate-400 transition-colors hover:bg-[#1f2635] hover:text-indigo-300"
        >
          <FolderPlus className="h-3.5 w-3.5" />
        </button>
      </div>

      {adding && (
        <form onSubmit={handleCreate} className="mb-2 flex gap-1">
          <input
            type="text"
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Назва простору..."
            className="h-7 min-w-0 flex-1 rounded-md border border-indigo-500/50 bg-[#161b26] px-2 text-xs text-slate-100 placeholder-slate-500 outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-indigo-600 px-2 text-[11px] font-medium text-white hover:bg-indigo-500"
          >
            OK
          </button>
        </form>
      )}

      <div className="max-h-36 space-y-0.5 overflow-y-auto">
        {workspaces.map((ws) => {
          const isActive = ws.id === activeWorkspaceId;
          const count = countByWorkspace.get(ws.id) ?? 0;
          const isShared = ws.memberIds.length > 1;
          return (
            <ActionMenu
              key={ws.id}
              label="Дії з простором"
              actions={[
                {
                  label: 'Спільний доступ',
                  icon: <Users className="h-4 w-4" />,
                  onSelect: () => onManageMembers(ws.id),
                },
                {
                  label: 'Перейменувати',
                  icon: <Pencil className="h-4 w-4" />,
                  onSelect: () => onRenameWorkspace(ws.id, ws.name),
                },
                {
                  label: 'Видалити',
                  icon: <Trash2 className="h-4 w-4" />,
                  onSelect: () => onDeleteWorkspace(ws.id),
                  danger: true,
                },
              ]}
              className={`group flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition-colors ${
                isActive
                  ? 'bg-indigo-600/20 font-medium text-indigo-100 ring-1 ring-indigo-500/40'
                  : 'text-slate-400 hover:bg-[#161b26] hover:text-slate-100'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectWorkspace(ws.id)}
                className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
              >
                {isShared ? (
                  <Users
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isActive ? 'text-indigo-400' : 'text-emerald-400/80'
                    }`}
                  />
                ) : (
                  <Layers
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isActive ? 'text-indigo-400' : 'text-slate-500'
                    }`}
                  />
                )}
                <span className="truncate">{ws.name}</span>
              </button>
              <span className="shrink-0 text-[10px] text-slate-500">{count}</span>
            </ActionMenu>
          );
        })}
      </div>
    </div>
  );
}
