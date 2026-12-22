import { useState } from 'react';
import { FolderPlus } from 'lucide-react';
import type { Workspace } from '../../types/card';
import { WorkspacePicker } from '../workspace/WorkspacePicker';
import { CreateWorkspaceModal } from '../workspace/CreateWorkspaceModal';

interface WorkspaceListSectionProps {
  workspaces: Workspace[];
  currentUserId: string | null;
  onLeaveWorkspace: (id: string) => void;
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
  currentUserId,
  onLeaveWorkspace,
  activeWorkspaceId,
  onSelectWorkspace,
  onAddWorkspace,
  onRenameWorkspace,
  onDeleteWorkspace,
  onManageMembers,
}: WorkspaceListSectionProps) {
  const [adding, setAdding] = useState(false);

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

      {adding && <CreateWorkspaceModal onCancel={() => setAdding(false)} onCreate={name => {
        setAdding(false);
        onAddWorkspace(name);
      }} />}

      <WorkspacePicker
        workspaces={workspaces}
        currentUserId={currentUserId}
        onLeave={onLeaveWorkspace}
        selectedId={activeWorkspaceId}
        onSelect={onSelectWorkspace}
        onRename={onRenameWorkspace}
        onDelete={onDeleteWorkspace}
        onManageMembers={onManageMembers}
      />
    </div>
  );
}
