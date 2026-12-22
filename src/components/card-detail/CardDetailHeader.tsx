import { useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Copy, Save, Trash2, X } from 'lucide-react';
import { OptionPicker } from '../ui/OptionPicker';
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
  saveAction?: { dirty: boolean; saving: boolean; onSave: () => void };
}

export function CardDetailHeader({
  card,
  workspaceName,
  breadcrumbs,
  availableParents,
  onClose,
  onSelectCard,
  onChangeParent,
  onRequestDelete,
  saveAction,
}: CardDetailHeaderProps) {
  const [copiedFlag, setCopiedFlag] = useState(false);

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(card.contentMarkdown || card.title);
      setCopiedFlag(true);
      setTimeout(() => setCopiedFlag(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#262d3d] bg-[#0f131b] px-4 py-2.5 md:px-6">
      <div className="flex min-w-0 items-center gap-2">
          <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#262d3d] bg-[#161b26] px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-indigo-500/50 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          До полотна
        </button>

        <nav className="hidden min-w-0 items-center gap-1 text-xs text-slate-400 sm:flex">
          <button
            type="button"
            onClick={onClose}
            className="truncate rounded px-1.5 py-0.5 hover:bg-[#161b26] hover:text-slate-200"
          >
            {workspaceName}
          </button>
          {breadcrumbs.map((crumb, idx) => (
            <div key={crumb.id} className="flex min-w-0 items-center gap-1">
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-600" />
              <button
                type="button"
                onClick={() => onSelectCard(crumb.id)}
                className={`max-w-[160px] truncate rounded px-1.5 py-0.5 transition-colors ${
                  idx === breadcrumbs.length - 1
                    ? 'font-semibold text-indigo-300'
                    : 'hover:bg-[#161b26] hover:text-slate-200'
                }`}
              >
                {crumb.title}
              </button>
            </div>
          ))}
        </nav>
      </div>

      <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-1.5">
        <OptionPicker label="Батьківська сторінка" value={card.parentId ?? ''}
          onChange={value => onChangeParent(value || null)}
          options={[{ value: '', label: 'Головний рівень' }, ...availableParents.map(parent => ({
            value: parent.id, label: parent.title,
          }))]} className="min-w-0 flex-1 max-w-[180px]" />

        <button
          type="button"
          onClick={() => void handleCopyMarkdown()}
          title="Копіювати Markdown"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#262d3d] bg-[#161b26] px-2.5 text-xs text-slate-300 transition-colors hover:border-indigo-500/50 hover:text-white"
        >
          {copiedFlag ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden text-emerald-400 sm:inline">Скопійовано</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Копіювати</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onRequestDelete}
          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-rose-500"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Видалити карточку</span>
        </button>

        {saveAction && (
          <button type="button" onClick={saveAction.onSave} disabled={!saveAction.dirty || saveAction.saving}
            aria-label="Зберегти"
            className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white transition-colors enabled:hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-[#161b26] disabled:text-slate-500">
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{saveAction.saving ? 'Збереження…' : 'Зберегти'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          title="Закрити"
          aria-label="Закрити"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#262d3d] bg-[#161b26] text-slate-400 transition-colors hover:border-slate-500 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
