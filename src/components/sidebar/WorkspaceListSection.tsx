import { useState } from 'react';
import { FolderPlus, Settings2 } from 'lucide-react';
import type { Workspace } from '../../types/card';
import { WorkspacePicker } from '../workspace/WorkspacePicker';
import { CreateWorkspaceModal } from '../workspace/CreateWorkspaceModal';

interface WorkspaceListSectionProps {
  onOpenSettings?: () => void;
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
  onOpenSettings,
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

  if (onOpenSettings) return <div className="border-b border-[#39545a] px-3 py-3">
    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Робочий простір</div>
    <button type="button" onClick={onOpenSettings} className="flex h-10 w-full items-center gap-2 rounded-lg border border-[#39545a] bg-[#263940] px-2 text-sm text-slate-200">
      <span>{workspaces.find(w => w.id === activeWorkspaceId)?.appearance?.icon ?? '🗂️'}</span>
      <span className="min-w-0 flex-1 truncate text-left">{workspaces.find(w => w.id === activeWorkspaceId)?.name ?? 'Обрати простір'}</span>
      <Settings2 className="h-4 w-4 shrink-0 text-indigo-400" />
    </button>
  </div>;

  return (
    <div className="border-b border-[#39545a] px-2.5 py-2.5">
      <div className="mb-1.5 flex items-center justify-between px-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Розділи
        </span>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          title="Створити новий розділ"
          className="flex h-5 w-5 items-center justify-center rounded text-slate-400 transition-colors hover:bg-[#304650] hover:text-indigo-300"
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
