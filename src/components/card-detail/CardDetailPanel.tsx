import { useMemo, useState } from 'react';
import { CheckCircle2, CheckSquare, Image as ImageIcon, Link2 } from 'lucide-react';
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
}: CardDetailPanelProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [nudgingTodoId, setNudgingTodoId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'todos' | 'links' | 'images' | null>(null);

  const {
    reminders,
    reminderError,
    reminderTodoId,
    setReminderTodoId,
    refreshReminders,
    clearTodoReminder,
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

            <CardContentSection
              key={card.id}
              contentMarkdown={card.contentMarkdown}
              contentHtml={card.contentHtml}
              images={card.images}
              onSaveImages={(contentMarkdown, images) => onUpdate(card.id, { contentMarkdown, contentHtml: '', images })}
              onSaveMarkdown={(contentMarkdown) =>
                onUpdate(card.id, { contentMarkdown, contentHtml: '' })
              }
            />

            <div className="space-y-3">
              <div role="tablist" aria-label="Вкладення карточки" className="flex flex-wrap gap-2">
                {(
                  [
                    {
                      id: 'todos',
                      label: 'Задачі',
                      count: stats.total > 0 ? `${stats.completed}/${stats.total}` : '0',
                      icon: <CheckSquare className="h-4 w-4" />,
                    },
                    {
                      id: 'links',
                      label: 'Посилання',
                      count: String(card.links.length),
                      icon: <Link2 className="h-4 w-4" />,
                    },
                    {
                      id: 'images',
                      label: 'Зображення',
                      count: String(card.images.length),
                      icon: <ImageIcon className="h-4 w-4" />,
                    },
                  ] as const
                ).map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveTab((prev) => (prev === tab.id ? null : tab.id))}
                      className={`inline-flex h-9 items-center gap-2 rounded-xl border px-3.5 text-xs font-medium transition-colors ${
                        isActive
                          ? 'border-indigo-500/60 bg-indigo-600/20 text-indigo-200'
                          : 'border-[#262d3d] bg-[#121620] text-slate-400 hover:border-[#343d50] hover:text-slate-200'
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                          isActive ? 'bg-indigo-500/30 text-indigo-100' : 'bg-[#1b2230] text-slate-400'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeTab === 'todos' && (
                <CardTodosSection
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
                    if (!card.todos.find((todo) => todo.id === todoId)?.isCompleted) {
                      clearTodoReminder(todoId);
                    }
                    onUpdate(card.id, {
                      todos: card.todos.map((t) =>
                        t.id === todoId ? { ...t, isCompleted: !t.isCompleted } : t,
                      ),
                    });
                  }}
                  onDeleteTodo={(todoId) => {
                    clearTodoReminder(todoId);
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
              )}

              {activeTab === 'links' && (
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
              )}

              {activeTab === 'images' && (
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
              )}
            </div>

            <CardChildrenSection
              parentId={card.id}
              childCards={childCards}
              workspaceCards={workspaceCards}
              onSelectCard={onSelectCard}
              onAddChild={onAddChild}
            />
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
