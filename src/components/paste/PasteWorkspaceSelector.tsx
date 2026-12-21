import type { Workspace } from '../../types/card';

interface PasteWorkspaceSelectorProps {
  workspaces: Workspace[];
  selectedId: string;
  onSelect: (id: string) => void;
  showEmptyHint: boolean;
}

export function PasteWorkspaceSelector({
  workspaces,
  selectedId,
  onSelect,
  showEmptyHint,
}: PasteWorkspaceSelectorProps) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-slate-300">Простір для збереження</legend>
      <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-[#262d3d] bg-[#0f131b] p-1">
        {workspaces.map((workspace) => (
          <label
            key={workspace.id}
            className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-slate-200 hover:bg-[#1f2635]"
          >
            <input
              type="radio"
              name="paste-workspace"
              value={workspace.id}
              checked={selectedId === workspace.id}
              onChange={() => onSelect(workspace.id)}
              className="accent-indigo-500"
            />
            {workspace.name}
          </label>
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-400">Карточку буде додано в корінь простору.</p>
      {showEmptyHint && (
        <p className="mt-2 text-xs text-amber-300">
          Буфер порожній або недоступний. Встав текст у поле нижче.
        </p>
      )}
    </fieldset>
  );
}
