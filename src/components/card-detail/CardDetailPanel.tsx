import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, CheckSquare, FileText, Paperclip, Plus } from 'lucide-react';
import { useCardReminders } from '../../hooks/useCardReminders';
import { formatTimestamp } from '../../lib/clipboard';
import { removeImageReferences } from '../../lib/inlineImages';
import { sendNudge } from '../../lib/reminders';
import {
  computeCardStats,
  createId,
  getAncestorsPath,
  getSubtreeIds,
  sortCardsByOrder,
} from '../../lib/tree';
import type { CardItem, TodoItem, WorkspaceMember } from '../../types/card';
import { ReminderDialog } from '../reminders/ReminderDialog';
import { CardChildrenSection } from './CardChildrenSection';
import { CardContentSection } from './CardContentSection';
import { CardDeleteModal } from './CardDeleteModal';
import { CardDetailHeader } from './CardDetailHeader';
import { CardImagesSection } from './CardImagesSection';
import { CardLinksSection } from './CardLinksSection';
import { CardTodosSection } from './CardTodosSection';

interface CardDetailPanelProps {
  card: CardItem;
  userId: string | null;
  currentUserName?: string;
  workspaceName: string;
  workspaceCards: CardItem[];
  workspaceMembers?: WorkspaceMember[];
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<CardItem>) => void;
  onAddChild: (parentId: string) => void;
  onDelete: (id: string, mode: 'subtree' | 'reparent') => void;
  onSelectCard: (id: string) => void;
  onToast?: (message: string) => void;
  saveAction?: { dirty: boolean; saving: boolean; onSave: () => void };
}

export function CardDetailPanel({
  card,
  userId,
  currentUserName = 'Учасник',
  workspaceName,
  workspaceCards,
  workspaceMembers = [],
  onClose,
  onUpdate,
  onAddChild,
  onDelete,
  onSelectCard,
  onToast,
  saveAction,
}: CardDetailPanelProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [nudgingTodoId, setNudgingTodoId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'content' | 'todos' | 'attachments'>('content');
  const [tabDirection, setTabDirection] = useState<'left' | 'right'>('right');
  const TAB_ORDER = ['content', 'todos', 'attachments'] as const;

  const selectTab = (next: 'content' | 'todos' | 'attachments') => {
    if (next === activeTab) return;
    setTabDirection(TAB_ORDER.indexOf(next) > TAB_ORDER.indexOf(activeTab) ? 'right' : 'left');
    setActiveTab(next);
  };
  useEffect(() => { setActiveTab('content'); }, [card.id]);

  const {
    reminders,
    reminderError,
    reminderTodoId,
    setReminderTodoId,
    refreshReminders,
  } = useCardReminders(userId, card.id);

  const stats = useMemo(() => computeCardStats(card), [card]);
  const breadcrumbs = useMemo(
    () => getAncestorsPath(workspaceCards, card.id),
    [workspaceCards, card.id],
  );
  const childCards = useMemo(
    () => workspaceCards.filter((c) => c.parentId === card.id).sort(sortCardsByOrder),
    [workspaceCards, card.id],
  );
  const subtreeIds = useMemo(
    () => getSubtreeIds(workspaceCards, card.id),
    [workspaceCards, card.id],
  );
  const availableParents = useMemo(
    () => workspaceCards.filter((c) => !subtreeIds.has(c.id)),
    [workspaceCards, subtreeIds],
  );

  const reminderTodo = reminderTodoId
    ? card.todos.find((todo) => todo.id === reminderTodoId)
    : undefined;
  const reminderTargetUid = reminderTodo?.assigneeId ?? userId;
  const reminderTargetMember = reminderTargetUid
    ? workspaceMembers.find((m) => m.uid === reminderTargetUid)
    : undefined;

  const handleNudgeTodo = async (todo: TodoItem) => {
    if (!userId) {
      onToast?.('Увійди через Google, щоб надсилати сповіщення.');
      return;
    }
    const otherMembers = workspaceMembers.filter((m) => m.uid !== userId);
    const targetUid = todo.assigneeId ?? (otherMembers.length === 1 ? otherMembers[0].uid : null);
    if (!targetUid) {
      onToast?.('Обери виконавця задачі, щоб штовхнути.');
      return;
    }
    setNudgingTodoId(todo.id);
    try {
      const res = await sendNudge(userId, targetUid, card.id, card.workspaceId, todo.text, currentUserName);
      if (res.ok) onToast?.('Сповіщення надіслано!');
      else if (res.reason === 'no_subscriptions') onToast?.('У користувача ще не увімкнені push-сповіщення.');
      else onToast?.('Не вдалося доставити сповіщення.');
    } catch (cause) {
      onToast?.(cause instanceof Error ? cause.message : 'Помилка надсилання сповіщення.');
    } finally {
      setNudgingTodoId(null);
    }
  };

  return (
    <>
      {reminderTodo && (
        <ReminderDialog
          userId={userId}
          cardId={card.id}
          workspaceId={card.workspaceId}
          todoId={reminderTodo.id}
          text={reminderTodo.text}
          dueAt={reminders[reminderTodo.id]}
          targetUid={reminderTargetUid}
          targetName={reminderTargetMember?.displayName}
          onClose={() => {
            setReminderTodoId(null);
            refreshReminders();
          }}
        />
      )}

      <div className="flex h-full w-full flex-col bg-[#0d1017]">
        <CardDetailHeader
          card={card}
          workspaceName={workspaceName}
          breadcrumbs={breadcrumbs}
          availableParents={availableParents}
          onClose={onClose}
          onSelectCard={onSelectCard}
          onChangeParent={(parentId) => onUpdate(card.id, { parentId, position: undefined })}
          onRequestDelete={() => setShowDeleteConfirm(true)}
          saveAction={saveAction}
        />

        <div className="flex-1 overflow-y-auto px-4 py-6 md:px-10 md:py-8">
          <div className="mx-auto max-w-4xl space-y-7">
            <div>
              <input
                type="text"
                value={card.title}
                onChange={(e) => onUpdate(card.id, { title: e.target.value })}
                className="w-full bg-transparent text-2xl font-bold tracking-tight text-white outline-none placeholder-slate-600 md:text-3xl"
                placeholder="Назва сторінки..."
              />
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span>Скопійовано: {formatTimestamp(card.copiedAt)}</span>
                {stats.total > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" />
                    Задачі: {stats.completed}/{stats.total} ({stats.percent}%)
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262d3d] pb-3">
              <div role="tablist" aria-label="Розділи картки" className="flex flex-wrap gap-1.5">
                {([
                  { id: 'content', label: 'Вміст', icon: FileText },
                  { id: 'todos', label: card.taskListMode === 'list' ? 'Список' : 'Задачі', icon: CheckSquare },
                  { id: 'attachments', label: 'Вкладення', icon: Paperclip },
                ] as const).map(({ id, label, icon: Icon }) => (
                  <button key={id} type="button" role="tab" aria-selected={activeTab === id}
                    onClick={() => selectTab(id)}
                    className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${activeTab === id
                      ? 'border-indigo-500/60 bg-indigo-600/20 text-indigo-200'
                      : 'border-[#262d3d] bg-[#121620] text-slate-400 hover:text-white'}`}>
                    <Icon className="h-4 w-4" /> {label}
                    {id === 'todos' && stats.total > 0 && <span className="text-xs">{stats.completed}/{stats.total}</span>}
                    {id === 'attachments' && card.links.length + card.images.length > 0 &&
                      <span className="text-xs">{card.links.length + card.images.length}</span>}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => onAddChild(card.id)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-500">
                <Plus className="h-4 w-4" /> Додати підсторінку
              </button>
            </div>

            <div className="overflow-x-hidden">
            {activeTab === 'content' && (
              <div key="tab-content" className={`${tabDirection === 'right' ? 'animate-slide-from-right' : 'animate-slide-from-left'} space-y-5`}>
                <CardContentSection
                  key={card.id}
                  contentMarkdown={card.contentMarkdown}
                  contentHtml={card.contentHtml}
                  images={card.images}
                  onSaveImages={(contentMarkdown, images) => onUpdate(card.id, { contentMarkdown, contentHtml: '', images })}
                  onSaveMarkdown={contentMarkdown => onUpdate(card.id, { contentMarkdown, contentHtml: '' })}
                />
                {childCards.length > 0 && (
                  <CardChildrenSection childCards={childCards} workspaceCards={workspaceCards} onSelectCard={onSelectCard} />
                )}
              </div>
            )}

              {activeTab === 'todos' && (
                <div key="tab-todos" className={tabDirection === 'right' ? 'animate-slide-from-right' : 'animate-slide-from-left'}>
                <CardTodosSection
                  key={card.id}
                  listMode={card.taskListMode === 'list'}
                  onListModeChange={listMode => onUpdate(card.id, { taskListMode: listMode ? 'list' : 'checklist' })}
                  onClearTodos={() => onUpdate(card.id, { todos: [] })}
                  onAddMany={texts => onUpdate(card.id, {
                    todos: [...card.todos, ...texts.map(text => ({ id: createId(), text, isCompleted: false }))],
                  })}
                  onAssignAll={assigneeId => onUpdate(card.id, {
                    todos: card.todos.map(todo => ({ ...todo, assigneeId })),
                  })}
                  strictOrder={card.strictTaskOrder ?? false}
                  onStrictOrderChange={strictTaskOrder => onUpdate(card.id, { strictTaskOrder })}
                  onReorder={todos => onUpdate(card.id, { todos })}
                  todos={card.todos}
                  stats={stats}
                  reminders={reminders}
                  reminderError={reminderError}
                  members={workspaceMembers}
                  nudgingTodoId={nudgingTodoId}
                  onAddTodo={(text) =>
                    onUpdate(card.id, {
                      todos: [...card.todos, { id: createId(), text, isCompleted: false }],
                    })
                  }
                  onToggleTodo={(todoId) => {
                    onUpdate(card.id, {
                      todos: card.todos.map((t) =>
                        t.id === todoId ? { ...t, isCompleted: !t.isCompleted } : t,
                      ),
                    });
                  }}
                  onDeleteTodo={(todoId) => {
                    onUpdate(card.id, {
                      todos: card.todos.filter((t) => t.id !== todoId),
                    });
                  }}
                  onAssignTodo={(todoId, assigneeId) =>
                    onUpdate(card.id, {
                      todos: card.todos.map((t) =>
                        t.id === todoId ? { ...t, assigneeId } : t,
                      ),
                    })
                  }
                  onNudgeTodo={(todo) => void handleNudgeTodo(todo)}
                  onOpenReminder={setReminderTodoId}
                />
                </div>
              )}

              {activeTab === 'attachments' && (
              <div key="tab-attachments" className={`${tabDirection === 'right' ? 'animate-slide-from-right' : 'animate-slide-from-left'} space-y-3`}>
                <CardLinksSection
                  links={card.links}
                  onAddLink={(url, label) =>
                    onUpdate(card.id, {
                      links: [...card.links, { id: createId(), url, label }],
                    })
                  }
                  onDeleteLink={(linkId) =>
                    onUpdate(card.id, {
                      links: card.links.filter((l) => l.id !== linkId),
                    })
                  }
                />
                <CardImagesSection
                  images={card.images}
                  onAddImage={(dataUrl, name) =>
                    onUpdate(card.id, {
                      images: [...card.images, { id: createId(), dataUrl, name }],
                    })
                  }
                  onDeleteImage={(imgId) =>
                    onUpdate(card.id, {
                      images: card.images.filter((img) => img.id !== imgId),
                      contentMarkdown: removeImageReferences(card.contentMarkdown, imgId),
                      contentHtml: '', 
                    })
                  }
                />
              </div>
            )}
            </div>
          </div>
        </div>

        {showDeleteConfirm && (
          <CardDeleteModal
            title={card.title}
            childCount={childCards.length}
            onDelete={(mode) => {
              onDelete(card.id, mode);
              setShowDeleteConfirm(false);
            }}
            onCancel={() => setShowDeleteConfirm(false)}
          />
        )}
      </div>
    </>
  );
}
