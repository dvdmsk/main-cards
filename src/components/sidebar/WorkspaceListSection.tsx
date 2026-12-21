import { useState } from 'react';
import { FolderPlus } from 'lucide-react';
import type { Workspace } from '../../types/card';
import { WorkspacePicker } from '../workspace/WorkspacePicker';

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

      <WorkspacePicker
        workspaces={workspaces}
        selectedId={activeWorkspaceId}
        onSelect={onSelectWorkspace}
        onRename={onRenameWorkspace}
        onDelete={onDeleteWorkspace}
        onManageMembers={onManageMembers}
      />
    </div>
  );
}
