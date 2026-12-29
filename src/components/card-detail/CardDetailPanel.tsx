import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileText, ListTodo, Paperclip, Palette } from 'lucide-react';
import { NoteVisualDialog } from '../canvas/NoteVisual';
import { useCardReminders } from '../../hooks/useCardReminders';
import { useSwipeTabs } from '../../hooks/useSwipeTabs';
import { compressImageToDataUrl } from '../../lib/clipboard';
import { addTaskAttachment, readAttachmentFile } from '../../lib/taskAttachments';
import { noteCreatedAt, formatCreatedAt } from '../../lib/createdDates';
import { removeImageReferences } from '../../lib/inlineImages';
import { setTaskCompletion } from '../../lib/taskHistory';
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
import { TaskAttachments } from '../tasks/TaskAttachments';
import { TaskPlanDialog } from '../tasks/TaskPlanDialog';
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
  saveAction?: { dirty: boolean; saving: boolean; onSave: () => void; onDiscard?: () => void };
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
  onDelete,
  onSelectCard,
  onToast,
  saveAction,
}: CardDetailPanelProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [planningTodoId, setPlanningTodoId] = useState<string | null>(null);
  const [nudgingTodoId, setNudgingTodoId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'note' | 'checklist'>('note');
  const noteSwipeTabs = useSwipeTabs<'note' | 'checklist'>({
    items: ['note', 'checklist'],
    active: activeTab,
    onChange: setActiveTab,
  });
  const [showAttachments, setShowAttachments] = useState(false);
  const [showVisual, setShowVisual] = useState(false);
  const [draggingFile, setDraggingFile] = useState(false);

  useEffect(() => {
    if (!draggingFile) return;
    const clear = () => setDraggingFile(false);
    window.addEventListener('dragend', clear);
    window.addEventListener('drop', clear);
    return () => {
      window.removeEventListener('dragend', clear);
      window.removeEventListener('drop', clear);
    };
  }, [draggingFile]);
  useEffect(() => {
    setActiveTab('note');
    setShowAttachments(false);
    setShowVisual(false);
  }, [card.id]);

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
    const targetUid = todo.assigneeId ?? (otherMembers.length === 1 ? otherMembers[0].uid : otherMembers.length === 0 ? userId : null);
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
      {showVisual && <NoteVisualDialog card={card} onSave={patch => onUpdate(card.id, patch)}
        onClose={() => setShowVisual(false)} />}
      {planningTodoId && <TaskPlanDialog
        value={card.todos.find(todo => todo.id === planningTodoId)?.plannedDate}
        onSave={plannedDate => onUpdate(card.id, { todos: card.todos.map(todo => todo.id === planningTodoId ? { ...todo, plannedDate } : todo) })}
        onClose={() => setPlanningTodoId(null)} />}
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

      <div className="note-edit-surface flex h-full w-full flex-col bg-[#18272e]">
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
          <div className="mx-auto min-w-0 max-w-4xl space-y-7">
            <div>
              <input
                type="text"
                value={card.title}
                onChange={(e) => onUpdate(card.id, { title: e.target.value })}
                className="note-title-input w-full bg-transparent text-2xl font-bold tracking-tight text-white outline-none placeholder-slate-600 md:text-3xl"
                placeholder="Назва сторінки..."
              />
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span>Створено: {formatCreatedAt(noteCreatedAt(card))}</span>
                {stats.total > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" />
                    Задачі: {stats.completed}/{stats.total} ({stats.percent}%)
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div role="tablist" aria-label="Розділи нотатки" className="folder-tabs">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'note'}
                    onClick={() => setActiveTab('note')}
                    className="folder-tab"
                  >
                    <FileText className="h-3.5 w-3.5" /> Нотатка
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'checklist'}
                    onClick={() => setActiveTab('checklist')}
                    className="folder-tab"
                  >
                    <ListTodo className="h-3.5 w-3.5" /> Чекліст
                    {stats.total > 0 && <span className="opacity-80">({stats.completed}/{stats.total})</span>}
                  </button>
                </div>
                <button type="button" onClick={() => setShowVisual(true)}
                  className="mb-1.5 inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#39545a] px-2.5 text-xs text-slate-300 hover:text-white">
                  <Palette className="h-3.5 w-3.5" /> Вигляд нотатки
                </button>
              </div>

              <div
                onDragOver={(event) => {
                  if (Array.from(event.dataTransfer.types).includes('Files')) {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'copy';
                    if (!draggingFile) setDraggingFile(true);
                  }
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node)) setDraggingFile(false);
                }}
                onDrop={(event) => {
                  const files = Array.from(event.dataTransfer.files ?? []);
                  if (!files.length) return;
                  event.preventDefault();
                  event.stopPropagation();
                  setDraggingFile(false);
                  void (async () => {
                    const addedImages = [...card.images];
                    const textParts: string[] = [];
                    const otherFiles: File[] = [];
                    for (const file of files) {
                      if (file.type.startsWith('image/')) {
                        try {
                          const dataUrl = await compressImageToDataUrl(file);
                          addedImages.push({ id: createId(), dataUrl, name: file.name });
                        } catch { otherFiles.push(file); }
                      } else if (
                        file.type.startsWith('text/') ||
                        /\.(md|txt|html?|json|csv|xml|log)$/i.test(file.name)
                      ) {
                        const content = await file.text();
                        if (content.trim()) textParts.push(content.trim());
                      } else {
                        otherFiles.push(file);
                      }
                    }
                    const patch: Partial<CardItem> = {};
                    if (addedImages.length !== card.images.length) {
                      patch.images = addedImages;
                      setShowAttachments(true);
                    }
                    if (textParts.length) {
                      const merged = [card.contentMarkdown, ...textParts].filter(Boolean).join('\n\n');
                      patch.contentMarkdown = merged;
                      patch.contentHtml = '';
                    }
                    if (Object.keys(patch).length > 0) {
                      onUpdate(card.id, patch);
                      onToast?.(textParts.length && addedImages.length !== card.images.length
                        ? 'Файли додано до нотатки'
                        : textParts.length ? 'Текст файлу вставлено в нотатку' : 'Зображення додано');
                    }
                    if (otherFiles.length > 0) {
                      setShowAttachments(true);
                      try {
                        for (const file of otherFiles) {
                          const content = await readAttachmentFile(file);
                          await addTaskAttachment(card.workspaceId, {
                            taskKey: `note:${card.id}`,
                            kind: 'file',
                            name: file.name.slice(0, 200) || 'Файл',
                            mime: file.type || 'application/octet-stream',
                            content,
                          });
                        }
                        onToast?.(otherFiles.length > 1 ? `Прикріплено файлів: ${otherFiles.length}` : 'Файл прикріплено до нотатки');
                      } catch (err) {
                        onToast?.(err instanceof Error ? err.message : 'Не вдалося прикріпити файл.');
                      }
                    }
                  })();
                }}
                className={`folder-tab-panel transition-colors ${draggingFile ? 'drop-zone-active' : ''}`}
                {...noteSwipeTabs}
              >
            {activeTab === 'note' ? (
              <div key="tab-note" className="animate-slide-from-left space-y-5">
                <CardContentSection
                  key={card.id}
                  title={card.title}
                  contentMarkdown={card.contentMarkdown}
                  contentHtml={card.contentHtml}
                  images={card.images}
                  onSaveImages={(contentMarkdown, images) => onUpdate(card.id, { contentMarkdown, contentHtml: '', images })}
                  onSaveMarkdown={contentMarkdown => onUpdate(card.id, { contentMarkdown, contentHtml: '' })}
                />

                <div>
                  <button
                    type="button"
                    aria-expanded={showAttachments}
                    onClick={() => setShowAttachments(v => !v)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#39545a] px-3 text-xs text-slate-300 hover:text-white"
                  >
                    <Paperclip className="h-4 w-4" />
                    Вкладення
                    {(card.images.length + card.links.length > 0) && (
                      <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px]">
                        {card.images.length + card.links.length}
                      </span>
                    )}
                  </button>
                  {showAttachments && (
                    <div className="animate-tab-in mt-3 space-y-3">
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
                      <TaskAttachments workspaceId={card.workspaceId} taskKey={`note:${card.id}`} />
                    </div>
                  )}
                </div>

              </div>
            ) : (
              <div key="tab-checklist" className="animate-slide-from-right">
                <CardTodosSection
                  accentColor={card.graphColor}
                  cardId={card.id}
                  workspaceId={card.workspaceId}
                  onToast={onToast}
                  key={card.id}
                  listMode={card.taskListMode === 'list'}
                  onListModeChange={listMode => onUpdate(card.id, { taskListMode: listMode ? 'list' : 'checklist' })}
                  onClearTodos={() => onUpdate(card.id, { todos: [] })}
                  onAddMany={texts => onUpdate(card.id, {
                    todos: [...card.todos, ...texts.map(text => ({ id: createId(), text, isCompleted: false, createdAt: new Date().toISOString() }))],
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
                      todos: [...card.todos, { id: createId(), text, isCompleted: false, createdAt: new Date().toISOString() }],
                    })
                  }
                  onToggleTodo={(todoId) => {
                    onUpdate(card.id, {
                      todos: card.todos.map((t) =>
                        t.id === todoId ? setTaskCompletion(t, !t.isCompleted, userId) : t,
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
                  onPlanTodo={setPlanningTodoId}
                />
              </div>
            )}
              </div>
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
