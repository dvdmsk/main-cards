import { useState } from 'react';
import { FolderPlus } from 'lucide-react';
import { CreateWorkspaceModal } from './CreateWorkspaceModal';
import type { Workspace } from '../../types/card';
import { WorkspacePicker } from './WorkspacePicker';

interface MobileWorkspaceBarProps {
  workspaces: Workspace[];
  currentUserId: string | null;
  onLeaveWorkspace: (id: string) => void;
  selectedWorkspaceId: string;
  onSelectWorkspace: (workspaceId: string) => void;
  onAddWorkspace: (name: string) => void;
  onRenameWorkspace: (workspaceId: string, name: string) => void;
  onDeleteWorkspace: (workspaceId: string) => void;
  onManageMembers: (workspaceId: string) => void;
}

export function MobileWorkspaceBar({
  workspaces,
  currentUserId,
  onLeaveWorkspace,
  selectedWorkspaceId,
  onSelectWorkspace,
  onAddWorkspace,
  onRenameWorkspace,
  onDeleteWorkspace,
  onManageMembers,
}: MobileWorkspaceBarProps) {
  const [creating, setCreating] = useState(false);
  return (
    <>
    {creating && <CreateWorkspaceModal onCancel={() => setCreating(false)} onCreate={name => {
      setCreating(false);
      onAddWorkspace(name);
    }} />}
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#262d3d] bg-[#0d1017] px-3 py-2 md:hidden">
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <WorkspacePicker
          workspaces={workspaces}
          currentUserId={currentUserId}
          onLeave={onLeaveWorkspace}
          selectedId={selectedWorkspaceId}
          onSelect={onSelectWorkspace}
          onRename={onRenameWorkspace}
          onDelete={onDeleteWorkspace}
          onManageMembers={onManageMembers}
        />
        <button
          type="button"
          onClick={() => setCreating(true)}
          title="Новий розділ"
          aria-label="Створити новий розділ"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#262d3d] bg-[#161b26] text-slate-300"
        >
          <FolderPlus className="h-3.5 w-3.5" />
        </button>
      </div>


    </div>
    </>
  );
}
