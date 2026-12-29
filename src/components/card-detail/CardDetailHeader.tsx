import { ArrowLeft, RotateCcw, Save, Trash2, X } from 'lucide-react';
import type { CardItem } from '../../types/card';

interface CardDetailHeaderProps {
  card: CardItem;
  workspaceName: string;
  breadcrumbs: CardItem[];
  availableParents: CardItem[];
  onClose: () => void;
  onSelectCard: (id: string) => void;
  onChangeParent: (parentId: string | null) => void;
  onRequestDelete: () => void;
  saveAction?: { dirty: boolean; saving: boolean; onSave: () => void; onDiscard?: () => void };
}

export function CardDetailHeader({
  onClose,
  onRequestDelete,
  saveAction,
}: CardDetailHeaderProps) {
  return (
    <header className="note-edit-header flex shrink-0 items-center gap-2 border-b border-[#39545a] bg-[#1b2b33] px-3 py-2 md:px-6">
      <button type="button" onClick={onClose}
        className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-medium text-slate-300 hover:bg-[#263940] hover:text-white">
        <ArrowLeft className="h-4 w-4" /> Назад
      </button>
      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        {saveAction?.dirty && saveAction.onDiscard && (
          <button type="button" onClick={saveAction.onDiscard} disabled={saveAction.saving}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-[#39545a] hover:text-white">
            <RotateCcw className="h-3.5 w-3.5" /> Відмінити
          </button>
        )}
        {saveAction?.dirty && (
          <button type="button" onClick={saveAction.onSave} disabled={saveAction.saving}
            className="btn-save-pulse inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-sm font-semibold text-white">
            <Save className="h-4 w-4" /> {saveAction.saving ? 'Збереження…' : 'Зберегти'}
          </button>
        )}
        <button type="button" onClick={onRequestDelete} aria-label="Видалити нотатку" title="Видалити нотатку"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-rose-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300">
          <Trash2 className="h-4 w-4" />
        </button>
        <button type="button" onClick={onClose} aria-label="Закрити" title="Закрити"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-[#39545a] hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
