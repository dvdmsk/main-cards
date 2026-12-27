import { useState } from 'react';
import { CheckSquare, FileText, FolderPlus, Network, Settings2 } from 'lucide-react';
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
  isGraphView?: boolean;
  onSetGraphView?: (graph: boolean) => void;
  activeSection?: 'cards' | 'tasks';
  onSelectSection?: (section: 'cards' | 'tasks') => void;
  activeView?: 'cards' | 'tasks' | 'graph';
  onSelectView?: (view: 'cards' | 'tasks' | 'graph') => void;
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
  isGraphView = false,
  onSetGraphView,
  activeSection = 'cards',
  onSelectSection,
  activeView,
  onSelectView,
}: MobileWorkspaceBarProps) {
  const [creating, setCreating] = useState(false);
  const [settingsRotated, setSettingsRotated] = useState(false);
  if (onOpenSettings) {
    const selected = workspaces.find(w => w.id === selectedWorkspaceId);
    const handleOpenSettings = () => {
      setSettingsRotated(prev => !prev);
      onOpenSettings();
    };
    const resolvedView: 'cards' | 'tasks' | 'graph' = activeView ?? (isGraphView ? 'graph' : activeSection);
    const selectView = (next: 'cards' | 'tasks' | 'graph') => {
      if (onSelectView) { onSelectView(next); return; }
      if (next === 'graph') onSetGraphView?.(true);
      else { onSetGraphView?.(false); onSelectSection?.(next); }
    };
    return <div className="glass-chrome-sub shrink-0 border-b border-white/10 px-3 py-2 md:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 sm:flex-row sm:items-center">
        <button type="button" onClick={handleOpenSettings} className="group flex h-9 w-full min-w-0 items-center gap-2 rounded-lg border border-[#39545a] bg-[#263940] px-2.5 text-sm text-slate-200 sm:max-w-xs sm:flex-1">
          <span>{selected?.appearance?.icon ?? '🗂️'}</span><span className="min-w-0 flex-1 truncate text-left">{selected?.name ?? 'Робочий простір'}</span>
          <Settings2 className={`h-4 w-4 shrink-0 text-indigo-400 transition-transform duration-300 ease-out group-hover:rotate-90 ${settingsRotated ? 'rotate-90' : 'rotate-0'}`} />
        </button>
        <div
          role="tablist"
          aria-label="Розділ"
          data-mode={resolvedView}
          className="mode-toggle mode-toggle-3 w-full shrink-0 sm:ml-auto sm:w-auto"
        >
          <span aria-hidden="true" className="mode-toggle-thumb" />
          <button
            type="button"
            role="tab"
            aria-selected={resolvedView === 'cards'}
            aria-pressed={resolvedView === 'cards'}
            onClick={() => selectView('cards')}
            className="mode-toggle-btn"
          >
            <FileText className="h-3.5 w-3.5" /> Нотатки
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={resolvedView === 'tasks'}
            aria-pressed={resolvedView === 'tasks'}
            onClick={() => selectView('tasks')}
            className="mode-toggle-btn"
          >
            <CheckSquare className="h-3.5 w-3.5" /> Задачі
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={resolvedView === 'graph'}
            aria-pressed={resolvedView === 'graph'}
            onClick={() => selectView('graph')}
            className="mode-toggle-btn"
          >
            <Network className="h-3.5 w-3.5" /> Граф
          </button>
        </div>
      </div>
    </div>;
  }
  return (
    <>
    {creating && <CreateWorkspaceModal onCancel={() => setCreating(false)} onCreate={name => {
      setCreating(false);
      onAddWorkspace(name);
    }} />}
    <div className="glass-chrome-sub flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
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
