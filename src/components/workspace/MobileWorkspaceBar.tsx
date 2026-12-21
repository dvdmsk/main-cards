import { FolderPlus, List, Network, Users } from 'lucide-react';
import type { MobileViewMode, Workspace } from '../../types/card';
import { WorkspacePicker } from './WorkspacePicker';

interface MobileWorkspaceBarProps {
  workspaces: Workspace[];
  selectedWorkspaceId: string;
  mobileView: MobileViewMode;
  onSelectWorkspace: (workspaceId: string) => void;
  onAddWorkspace: (name: string) => void;
  onRenameWorkspace: (workspaceId: string, name: string) => void;
  onDeleteWorkspace: (workspaceId: string) => void;
  onManageMembers: (workspaceId: string) => void;
  onChangeMobileView: (mode: MobileViewMode) => void;
}

export function MobileWorkspaceBar({
  workspaces,
  selectedWorkspaceId,
  mobileView,
  onSelectWorkspace,
  onAddWorkspace,
  onRenameWorkspace,
  onDeleteWorkspace,
  onManageMembers,
  onChangeMobileView,
}: MobileWorkspaceBarProps) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#262d3d] bg-[#0d1017] px-3 py-2 md:hidden">
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <WorkspacePicker
          workspaces={workspaces}
          selectedId={selectedWorkspaceId}
          onSelect={onSelectWorkspace}
          onRename={onRenameWorkspace}
          onDelete={onDeleteWorkspace}
          onManageMembers={onManageMembers}
        />
        <button
          type="button"
          onClick={() => onManageMembers(selectedWorkspaceId)}
          title="Спільний доступ"
          aria-label="Спільний доступ"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#262d3d] bg-[#161b26] text-slate-300"
        >
          <Users className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            const name = window.prompt('Назва нового простору:');
            if (name?.trim()) onAddWorkspace(name.trim());
          }}
          title="Новий простір"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#262d3d] bg-[#161b26] text-slate-300"
        >
          <FolderPlus className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="inline-flex shrink-0 rounded-xl border border-[#262d3d] bg-[#161b26] p-0.5">
        <button
          type="button"
          onClick={() => onChangeMobileView('list')}
          className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
            mobileView === 'list' ? 'bg-indigo-600 text-white' : 'text-slate-400'
          }`}
        >
          <List className="h-3.5 w-3.5" />
          Список
        </button>
        <button
          type="button"
          onClick={() => onChangeMobileView('graph')}
          className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
            mobileView === 'graph' ? 'bg-indigo-600 text-white' : 'text-slate-400'
          }`}
        >
          <Network className="h-3.5 w-3.5" />
          Граф
        </button>
      </div>
    </div>
  );
}
