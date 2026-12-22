import type { Workspace } from '../../types/card';
import { OptionPicker } from '../ui/OptionPicker';

interface PasteWorkspaceSelectorProps {
  workspaces: Workspace[];
  selectedId: string;
  onSelect: (id: string) => void;
  showEmptyHint: boolean;
}

export function PasteWorkspaceSelector({ workspaces, selectedId, onSelect, showEmptyHint }: PasteWorkspaceSelectorProps) {
  return (
    <div>
      <div className="mb-2 text-sm text-slate-300">Розділ для збереження</div>
      <OptionPicker label="Розділ для збереження" value={selectedId} onChange={onSelect}
        options={workspaces.map(workspace => ({ value: workspace.id, label: workspace.name }))} className="w-full" />
      <p className="mt-1 text-xs text-slate-400">Карточку буде додано на головний рівень розділу.</p>
      {showEmptyHint && <p className="mt-2 text-xs text-amber-300">Буфер порожній або недоступний. Встав текст у поле нижче.</p>}
    </div>
  );
}
