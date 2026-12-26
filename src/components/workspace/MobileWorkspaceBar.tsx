import { useState } from 'react';
import { FolderPlus, Settings2 } from 'lucide-react';
import { CreateWorkspaceModal } from './CreateWorkspaceModal';
import type { Workspace } from '../../types/card';
import { WorkspacePicker } from './WorkspacePicker';

interface MobileWorkspaceBarProps {
  onOpenSettings?: () => void;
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
  onOpenSettings,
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
  if (onOpenSettings) {
    const selected = workspaces.find(w => w.id === selectedWorkspaceId);
    return <div className="flex shrink-0 items-center border-b border-[#39545a] bg-[#18272e] px-3 py-2 md:hidden">
      <button type="button" onClick={onOpenSettings} className="flex h-10 w-full items-center gap-2 rounded-lg border border-[#39545a] bg-[#263940] px-2 text-sm text-slate-200">
        <span>{selected?.appearance?.icon ?? '🗂️'}</span><span className="min-w-0 flex-1 truncate text-left">{selected?.name ?? 'Робочий простір'}</span>
        <Settings2 className="h-5 w-5 text-indigo-400" />
      </button>
    </div>;
  }
  return (
    <>
    {creating && <CreateWorkspaceModal onCancel={() => setCreating(false)} onCreate={name => {
      setCreating(false);
      onAddWorkspace(name);
    }} />}
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#39545a] bg-[#18272e] px-3 py-2 md:hidden">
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
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#39545a] bg-[#263940] text-slate-300"
        >
          <FolderPlus className="h-3.5 w-3.5" />
        </button>
      </div>


    </div>
    </>
  );
}
