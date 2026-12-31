import { useEffect, useState } from 'react';
import type { CardItem, WorkspaceMember } from '../../types/card';
import { removeReminder } from '../../lib/reminders';
import { useSwipeBack } from '../../hooks/useSwipeBack';
import { useBackLayer } from '../../hooks/useBackStack';
import { CardDetailPanel } from './CardDetailPanel';

interface CardDetailModalProps {
  card: CardItem;
  isNew?: boolean;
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
  const { card, isNew = false, userId, blockEscapeClose, onUpdate, onClose, onSelectCard, onAddChild, onDelete, onToast } = props;
  const [patch, setPatch] = useState<Partial<CardItem>>({});
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [closing, setClosing] = useState(false);
  const dirty = Object.keys(patch).length > 0 || (isNew && Boolean(card.contentMarkdown.trim() || card.title.trim()));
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
    if (!dirty) { after?.(); return; }
    setSaving(true);
    setError('');
    try {
      const finalPatch = { ...patch };
      if (!draft.title.trim()) {
        const titleMatch = draft.contentMarkdown.match(/<title[^>]*>([^<]+)<\/title>/i);
        finalPatch.title = titleMatch?.[1]?.trim() || 'Нотатка без назви';
      }
      await onUpdate(card.id, finalPatch);
      if (userId && import.meta.env.VITE_PUSH_API_URL) {
        const remaining = new Map(draft.todos.map(todo => [todo.id, todo]));
        const removed = card.todos.filter(todo => !remaining.has(todo.id) ||
          (!todo.isCompleted && remaining.get(todo.id)?.isCompleted));
        void Promise.all(removed.map(todo => removeReminder(userId, card.id, todo.id)))
          .catch(() => onToast?.('Нотатку збережено. Не вдалося скасувати одне з нагадувань.'));
      }
      setPatch({});
      if (!isNew) onToast?.('Зміни збережено');
      after?.();
    } catch {
      setError('Не вдалося зберегти зміни. Спробуй ще раз.');
    } finally { setSaving(false); }
  }

  function guard(action: PendingAction) {
    if (saving || closing) return;
    if (action === onClose && !(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)) {
      setClosing(true);
      setTimeout(() => action(), 180);
      return;
    }
    action();
  }

  useSwipeBack({ enabled: !blockEscapeClose && !closing && !saving, onBack: () => guard(onClose) });
  useBackLayer(!closing && !saving, () => {
    if (!blockEscapeClose) guard(onClose);
  });

  return (
    <div className={`${closing ? 'animate-backdrop-out' : 'animate-backdrop-in'} fixed inset-0 z-40 flex items-center justify-center bg-black/40 sm:p-5`}
      onKeyDown={event => {
        if (!event.currentTarget.contains(event.target as Node)) return;
        if (event.key === 'Escape' && !blockEscapeClose && !event.defaultPrevented) {
          event.preventDefault(); guard(onClose);
        }
      }}
      onClick={event => { if (event.target === event.currentTarget) guard(onClose); }}>
      <div role="dialog" aria-modal="true" aria-label="Редагування нотатки" inert={saving}
        style={draft.graphColor && /^#[0-9a-f]{6}$/i.test(draft.graphColor) ? { '--note-color': draft.graphColor } as React.CSSProperties : undefined}
        className={`${closing ? 'animate-modal-out' : 'animate-modal-in'} flex h-full w-full flex-col overflow-hidden bg-[#18272e] shadow-2xl sm:h-[min(90vh,900px)] sm:max-w-5xl sm:rounded-2xl sm:border sm:border-[#39545a] ` + (draft.graphColor && /^#[0-9a-f]{6}$/i.test(draft.graphColor) ? 'note-theme' : '')}>
        <div className={`min-h-0 flex-1 ${saving ? 'pointer-events-none opacity-80' : ''}`}>
          <CardDetailPanel key={revision} {...props} card={draft} onUpdate={update}
            saveAction={{
              dirty,
              saving,
              onSave: () => void save(),
              onDiscard: () => { setPatch({}); setRevision(value => value + 1); setError(''); },
            }}
            onClose={() => guard(onClose)}
            onSelectCard={id => guard(() => onSelectCard(id))}
            onAddChild={id => guard(() => onAddChild(id))}
            onDelete={(id, mode) => guard(() => onDelete(id, mode))}
          />
        </div>
        {error && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[#39545a] note-edit-footer bg-[#23343d] px-4 py-3">
            <p role="alert" className="mr-auto text-xs text-rose-300">{error}</p>
          </div>
        )}
      </div>
    </div>
  );
}
