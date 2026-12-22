import { useEffect, useState } from 'react';
import type { CardItem, WorkspaceMember } from '../../types/card';
import { removeReminder } from '../../lib/reminders';
import { CardDetailPanel } from './CardDetailPanel';

interface CardDetailModalProps {
  card: CardItem;
  userId: string | null;
  currentUserName?: string;
  workspaceName: string;
  workspaceCards: CardItem[];
  workspaceMembers?: WorkspaceMember[];
  blockEscapeClose: boolean;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<CardItem>) => void | Promise<void>;
  onAddChild: (parentId: string) => void;
  onDelete: (id: string, mode: 'subtree' | 'reparent') => void;
  onSelectCard: (id: string) => void;
  onToast?: (message: string) => void;
}

type PendingAction = () => void;

export function CardDetailModal(props: CardDetailModalProps) {
  return <CardDraftSession key={props.card.id} {...props} />;
}

function CardDraftSession(props: CardDetailModalProps) {
  const { card, userId, blockEscapeClose, onUpdate, onClose, onSelectCard, onAddChild, onDelete, onToast } = props;
  const [patch, setPatch] = useState<Partial<CardItem>>({});
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [error, setError] = useState('');
  const dirty = Object.keys(patch).length > 0;
  const draft = { ...card, ...patch };

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function update(_id: string, changes: Partial<CardItem>) {
    setPatch(previous => {
      const next = { ...previous, ...changes };
      for (const key of Object.keys(next) as (keyof CardItem)[]) {
        if (JSON.stringify(next[key]) === JSON.stringify(card[key]) &&
            !(key === 'position' && next[key] === undefined && card.position !== undefined)) delete next[key];
      }
      return next;
    });
    setError('');
  }

  async function save(after?: PendingAction) {
    if (saving) return;
    if (!dirty) { setPending(null); after?.(); return; }
    setSaving(true);
    setError('');
    try {
      await onUpdate(card.id, patch);
      // Reminder records live in D1 and are cleaned up only after the card is saved.
      if (userId && import.meta.env.VITE_PUSH_API_URL) {
        const remaining = new Map(draft.todos.map(todo => [todo.id, todo]));
        const removed = card.todos.filter(todo => !remaining.has(todo.id) ||
          (!todo.isCompleted && remaining.get(todo.id)?.isCompleted));
        void Promise.all(removed.map(todo => removeReminder(userId, card.id, todo.id)))
          .catch(() => onToast?.('Картку збережено. Не вдалося скасувати одне з нагадувань.'));
      }
      setPatch({});
      setPending(null);
      onToast?.('Зміни збережено');
      after?.();
    } catch {
      setError('Не вдалося зберегти зміни. Спробуй ще раз.');
    } finally { setSaving(false); }
  }

  function guard(action: PendingAction) {
    if (saving) return;
    if (dirty) setPending(() => action);
    else action();
  }

  return (
    <div className="animate-backdrop-in fixed inset-0 z-40 flex items-center justify-center bg-black/60 sm:p-5"
      onKeyDown={event => {
        if (event.key === 'Escape' && !blockEscapeClose && !event.defaultPrevented && !pending) {
          event.preventDefault(); guard(onClose);
        }
      }}
      onClick={event => { if (event.target === event.currentTarget) guard(onClose); }}>
      <div role="dialog" aria-modal="true" aria-label="Редагування карточки" inert={Boolean(pending) || saving}
        className="animate-modal-in flex h-full w-full flex-col overflow-hidden bg-[#0d1017] shadow-2xl sm:h-[min(90vh,900px)] sm:max-w-5xl sm:rounded-2xl sm:border sm:border-[#262d3d]">
        <div className={`min-h-0 flex-1 ${saving ? 'pointer-events-none opacity-80' : ''}`}>
          <CardDetailPanel key={revision} {...props} card={draft} onUpdate={update}
            saveAction={{ dirty, saving, onSave: () => void save() }}
            onClose={() => guard(onClose)}
            onSelectCard={id => guard(() => onSelectCard(id))}
            onAddChild={id => guard(() => onAddChild(id))}
            onDelete={(id, mode) => guard(() => onDelete(id, mode))}
          />
        </div>
        {(dirty || error) && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[#262d3d] bg-[#121620] px-4 py-3">
          {error && <p role="alert" className="mr-auto text-xs text-rose-300">{error}</p>}
          <span className="mr-auto text-xs text-slate-400">{dirty ? 'Є незбережені зміни' : 'Усі зміни збережено'}</span>
          {dirty && <button type="button" disabled={saving} onClick={() => { setPatch({}); setRevision(value => value + 1); setError(''); }}
            className="rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-[#262d3d]">Відмінити зміни</button>}

        </div>}
      </div>
      {pending && (
        <div className="animate-backdrop-in fixed inset-0 z-[130] flex items-center justify-center bg-black/70 p-4">
          <div role="alertdialog" aria-modal="true" aria-label="Незбережені зміни"
            className="animate-modal-in w-full max-w-sm rounded-2xl border border-[#343d50] bg-[#161b26] p-5 text-slate-100 shadow-xl">
            <h2 className="text-lg font-semibold">Є незбережені зміни</h2>
            <p className="mt-2 text-sm text-slate-300">Локальні зміни буде втрачено, якщо продовжити без збереження.</p>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setPending(null)} disabled={saving} className="px-3 py-2 text-sm">Скасувати</button>
              <button type="button" disabled={saving} onClick={() => { const action = pending; setPatch({}); setRevision(value => value + 1); setPending(null); action(); }}
                className="rounded-lg px-3 py-2 text-sm text-rose-300">Відмінити зміни</button>
              <button type="button" disabled={saving} onClick={() => void save(pending)}
                className="rounded-lg bg-emerald-600 px-3 py-2 text-sm text-white hover:bg-emerald-500">Зберегти</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
