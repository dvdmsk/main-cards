import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Check, ChevronRight, Copy, FolderInput, Trash2 } from 'lucide-react';
import { OptionPicker } from '../ui/OptionPicker';
import { ActionMenu } from '../ui/ActionMenu';
import { Modal } from '../ui/Modal';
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
  card, workspaceName, breadcrumbs, availableParents, onClose, onSelectCard,
  onChangeParent, onRequestDelete, saveAction,
}: CardDetailHeaderProps) {
  const [copiedFlag, setCopiedFlag] = useState(false);
  const [moving, setMoving] = useState(false);

  async function copyCard() {
    try {
      await navigator.clipboard.writeText(card.contentMarkdown || card.title);
      setCopiedFlag(true);
      setTimeout(() => setCopiedFlag(false), 1800);
    } catch {
      // Clipboard access may be unavailable.
    }
  }

  return (
    <header className="note-edit-header flex shrink-0 items-center gap-2 border-b border-[#39545a] bg-[#1b2b33] px-3 py-2 md:px-6">
      <button type="button" onClick={onClose}
        className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-medium text-slate-300 hover:bg-[#263940] hover:text-white">
        <ArrowLeft className="h-4 w-4" /> Назад
      </button>
      <nav aria-label="Шлях нотатки" className="hidden min-w-0 items-center gap-1 text-xs text-slate-400 md:flex">
        <button type="button" onClick={onClose} className="truncate hover:text-white">{workspaceName}</button>
        {breadcrumbs.map(crumb => <div key={crumb.id} className="flex min-w-0 items-center gap-1">
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-600" />
          <button type="button" onClick={() => onSelectCard(crumb.id)} className="truncate hover:text-white">{crumb.title}</button>
        </div>)}
      </nav>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        {saveAction?.dirty && <button type="button" onClick={onClose} disabled={saveAction.saving}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-sm font-semibold text-white hover:bg-emerald-500">
          <Check className="h-4 w-4" /> {saveAction.saving ? 'Збереження…' : 'Готово'}
        </button>}
        <ActionMenu label="Дії з нотаткою" actions={[
          { label: 'Перемістити нотатку', icon: <FolderInput className="h-4 w-4" />, onSelect: () => setMoving(true) },
          { label: copiedFlag ? 'Скопійовано' : 'Копіювати текст', icon: <Copy className="h-4 w-4" />, onSelect: () => void copyCard() },
          { label: 'Видалити нотатку', icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: onRequestDelete },
        ]}>{null}</ActionMenu>
      </div>
      {moving && createPortal(<Modal accentColor={card.graphColor} ariaLabel="Розташування нотатки" zIndexClass="z-[110]" onClose={() => setMoving(false)}>
        <h2 className="mb-2 text-lg font-semibold text-white">Перемістити нотатку</h2>
        <p className="mb-4 text-sm text-slate-400">Обери батьківську нотатку або головний рівень простору.</p>
        <OptionPicker label="Розташування" value={card.parentId ?? ''} onChange={value => {
          onChangeParent(value || null);
          setMoving(false);
        }} options={[{ value: '', label: 'Головний рівень' }, ...availableParents.map(parent => ({
          value: parent.id, label: parent.title,
        }))]} className="w-full" />
        <button type="button" onClick={() => setMoving(false)} className="mt-4 rounded-lg px-3 py-2 text-sm text-slate-300">Закрити</button>
      </Modal>, document.body)}
    </header>
  );
}
