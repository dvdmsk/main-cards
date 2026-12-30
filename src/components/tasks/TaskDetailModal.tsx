import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  Clock,
  FileText,
  RotateCcw,
  Save,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { CardImage, CardItem, WorkspaceMember } from '../../types/card';
import { formatCreatedAt } from '../../lib/createdDates';
import { addTaskAttachment, readAttachmentFile } from '../../lib/taskAttachments';
import { CardContentSection } from '../card-detail/CardContentSection';
import { Modal } from '../ui/Modal';
import { OptionPicker } from '../ui/OptionPicker';
import { TaskText, taskTextParts } from '../ui/TaskText';
import { TaskAttachments } from './TaskAttachments';

export interface TaskDetailModalProps {
  isNew?: boolean;
  accentColor?: string | null;
  text: string;
  description?: string;
  descriptionImages?: CardImage[];
  isCompleted: boolean;
  createdAt?: string | null;
  plannedDate?: string | null;
  assigneeId?: string | null;
  noteId?: string | null;
  noteTitle?: string;
  canChangeNote?: boolean;
  cards?: CardItem[];
  members?: WorkspaceMember[];
  workspaceId?: string;
  attachmentKey?: string;
  busy?: boolean;
  onClose: () => void;
  onSave: (patch: {
    text: string;
    description?: string;
    descriptionImages?: CardImage[];
    isCompleted: boolean;
    noteId?: string | null;
    assigneeId?: string | null;
  }) => void | Promise<void>;
  onOpenNote?: (cardId: string) => void;
  onPlan?: () => void;
  onReminder?: () => void;
  onPing?: () => void;
  onDelete?: () => void;
}

const EMPTY_IMAGES: CardImage[] = [];

export function TaskDetailModal({
  isNew = false,
  accentColor,
  text: initialText,
  description: initialDescription = '',
  descriptionImages: initialDescriptionImages = EMPTY_IMAGES,
  isCompleted: initialCompleted,
  createdAt,
  plannedDate,
  assigneeId: initialAssigneeId = null,
  noteId: initialNoteId = null,
  noteTitle,
  canChangeNote = false,
  cards = [],
  members = [],
  workspaceId,
  attachmentKey,
  busy = false,
  onClose,
  onSave,
  onOpenNote,
  onPlan,
  onReminder,
  onPing,
  onDelete,
}: TaskDetailModalProps) {
  const [text, setText] = useState(initialText);
  const [description, setDescription] = useState(initialDescription);
  const [descriptionImages, setDescriptionImages] = useState<CardImage[]>(initialDescriptionImages);
  const [isCompleted, setIsCompleted] = useState(initialCompleted);
  const [noteId, setNoteId] = useState<string | null>(initialNoteId);
  const [assigneeId, setAssigneeId] = useState<string | null>(initialAssigneeId);
  const [resetKey, setResetKey] = useState(0);
  const [draggingFile, setDraggingFile] = useState(false);
  const [dropError, setDropError] = useState('');
  const [dropUploading, setDropUploading] = useState(false);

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

  const imagesKey = initialDescriptionImages.map((img) => img.id).join(',');

  useEffect(() => {
    setText(initialText);
    setDescription(initialDescription);
    setDescriptionImages(initialDescriptionImages);
    setIsCompleted(initialCompleted);
    setNoteId(initialNoteId);
    setAssigneeId(initialAssigneeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialText, initialDescription, imagesKey, initialCompleted, initialNoteId, initialAssigneeId]);

  const trimmed = text.trim();
  const hasTitleLinks = taskTextParts(text).some((part) => part.href);
  const imagesDirty =
    descriptionImages.length !== initialDescriptionImages.length ||
    descriptionImages.some((img, i) => img.id !== initialDescriptionImages[i]?.id);
  const isDirty =
    trimmed !== initialText.trim() ||
    description !== initialDescription ||
    imagesDirty ||
    isCompleted !== initialCompleted ||
    (canChangeNote && noteId !== initialNoteId) ||
    assigneeId !== initialAssigneeId;

  const hasContent = Boolean(trimmed || description.trim() || descriptionImages.length > 0);

  const submit = (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!hasContent || busy) return;
    const titleMatch = !trimmed ? description.match(/<title[^>]*>([^<]+)<\/title>/i) : null;
    const resolvedText = trimmed || titleMatch?.[1]?.trim() || 'Задача без назви';
    void onSave({
      text: resolvedText,
      description,
      descriptionImages,
      isCompleted,
      ...(canChangeNote ? { noteId } : {}),
      assigneeId,
    });
  };

  const discard = () => {
    setText(initialText);
    setDescription(initialDescription);
    setDescriptionImages(initialDescriptionImages);
    setIsCompleted(initialCompleted);
    setNoteId(initialNoteId);
    setAssigneeId(initialAssigneeId);
    setResetKey((k) => k + 1);
  };

  const resolvedNoteTitle =
    noteTitle ?? (noteId ? cards.find((c) => c.id === noteId)?.title : undefined);

  const ariaLabel = isNew ? 'Нова задача' : 'Деталі задачі';
  const showSave = isNew ? hasContent : isDirty;

  const effectiveAttachmentKey =
    workspaceId && attachmentKey
      ? isNew && noteId
        ? `card:${noteId}:${attachmentKey.replace(/^(?:card:[^:]+:|task:)/, '')}`
        : attachmentKey
      : undefined;

  const handleModalDrop = (event: React.DragEvent) => {
    const files = Array.from(event.dataTransfer.files ?? []);
    if (!files.length || !workspaceId || !effectiveAttachmentKey) return;
    event.preventDefault();
    event.stopPropagation();
    setDraggingFile(false);
    setDropError('');
    setDropUploading(true);
    void (async () => {
      try {
        for (const file of files) {
          const content = await readAttachmentFile(file);
          await addTaskAttachment(workspaceId, {
            taskKey: effectiveAttachmentKey,
            kind: 'file',
            name: file.name.slice(0, 200) || 'Файл',
            mime: file.type || 'application/octet-stream',
            content,
          });
        }
      } catch (err) {
        setDropError(err instanceof Error ? err.message : 'Не вдалося прикріпити файл.');
      } finally {
        setDropUploading(false);
      }
    })();
  };

  return (
    <Modal
      accentColor={accentColor}
      onClose={onClose}
      ariaLabel={ariaLabel}
      zIndexClass="z-[110]"
      panelClassName="max-h-[92dvh] w-full max-w-2xl overflow-hidden rounded-2xl border border-[#39545a] bg-[#1e2f35] shadow-2xl flex flex-col"
    >
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#324a52] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate text-base font-semibold text-white">{ariaLabel}</h2>
          <button
            type="button"
            aria-pressed={isCompleted}
            onClick={() => setIsCompleted((prev) => !prev)}
            className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 text-[11px] font-medium transition-colors ${
              isCompleted
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-[#3e5a63] bg-[#263940] text-slate-300 hover:border-teal-400/50 hover:text-white'
            }`}
          >
            {isCompleted && <Check className="h-3 w-3" />}
            {isCompleted ? 'Виконано' : 'Активна'}
          </button>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {!isNew && isDirty && (
            <button
              type="button"
              disabled={busy}
              onClick={discard}
              title="Відмінити зміни"
              aria-label="Відмінити"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-[#39545a] hover:text-white disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Відмінити</span>
            </button>
          )}
          {showSave && (
            <button
              type="submit"
              form="task-detail-form"
              disabled={busy || !hasContent}
              className="btn-save-pulse inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{isNew ? 'Додати' : 'Зберегти'}</span>
            </button>
          )}
          {!isNew && onDelete && (
            <button
              type="button"
              disabled={busy}
              onClick={onDelete}
              aria-label="Видалити"
              title="Видалити задачу"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-rose-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            aria-label="Закрити"
            title="Закрити"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-[#324a52] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable body */}
      <form
        id="task-detail-form"
        onSubmit={submit}
        onDragOver={(event) => {
          if (workspaceId && effectiveAttachmentKey && Array.from(event.dataTransfer.types).includes('Files')) {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'copy';
            if (!draggingFile) setDraggingFile(true);
          }
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) setDraggingFile(false);
        }}
        onDrop={handleModalDrop}
        className={`flex min-h-0 flex-1 flex-col transition-colors ${draggingFile ? 'drop-zone-active' : ''}`}
      >
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {(dropUploading || dropError) && (
            <p role={dropError ? 'alert' : 'status'} className={`rounded-lg px-3 py-2 text-xs ${dropError ? 'bg-rose-500/10 text-rose-300' : 'bg-teal-500/15 text-teal-200'}`}>
              {dropError || 'Завантаження перетягнутого файлу…'}
            </p>
          )}
          {/* Task title */}
          <div>
            <label
              htmlFor="task-detail-title"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              Назва задачі
            </label>
            <input
              id="task-detail-title"
              autoFocus={isNew}
              type="text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Назва задачі..."
              className={`w-full rounded-xl border border-[#324a52] bg-[#162328] px-3.5 py-2.5 text-sm outline-none transition-colors placeholder:text-slate-500 focus:border-teal-500/60 ${
                isCompleted ? 'text-slate-400 line-through' : 'text-slate-100'
              }`}
            />
            {hasTitleLinks && (
              <p className="mt-1.5 break-words px-1 text-xs text-slate-300">
                <TaskText text={text} />
              </p>
            )}
          </div>

          {/* Task description: exact same rich editor component as notes (Markdown + HTML/CSS + inline images) */}
          <CardContentSection
            key={resetKey}
            label="Опис"
            compact
            title={text}
            contentMarkdown={description}
            contentHtml=""
            images={descriptionImages}
            onSaveMarkdown={(md) => setDescription(md)}
            onSaveImages={(md, imgs) => {
              setDescription(md);
              setDescriptionImages(imgs);
            }}
          />

          {/* Meta badges right under description */}
          {(createdAt || plannedDate) && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {createdAt && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#263940] px-2.5 py-1 text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  Створено · {formatCreatedAt(createdAt)}
                </span>
              )}
              {plannedDate && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-teal-500/30 bg-teal-500/15 px-2.5 py-1 text-teal-200">
                  <CalendarDays className="h-3.5 w-3.5" />
                  Заплановано · {plannedDate}
                </span>
              )}
            </div>
          )}

          {/* Linked note */}
          {canChangeNote ? (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Нотатка
              </p>
              <OptionPicker
                label="Прикріпити до нотатки"
                className="w-full"
                value={noteId ?? ''}
                onChange={(value) => setNoteId(value || null)}
                options={[
                  { value: '', label: 'Без нотатки' },
                  ...cards.map((card) => ({ value: card.id, label: card.title })),
                ]}
              />
            </div>
          ) : (
            noteId &&
            resolvedNoteTitle &&
            onOpenNote && (
              <button
                type="button"
                onClick={() => onOpenNote(noteId)}
                className="group flex w-full items-center gap-2.5 rounded-xl border border-[#324a52] bg-[#24373e] px-3.5 py-2.5 text-left transition-colors hover:border-teal-500/50 hover:bg-[#2a4149]"
              >
                <FileText className="h-4 w-4 shrink-0 text-teal-300" />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Нотатка
                  </p>
                  <p className="truncate text-sm font-medium text-teal-100">{resolvedNoteTitle}</p>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-teal-200" />
              </button>
            )
          )}

          {/* Attachments */}
          {workspaceId && effectiveAttachmentKey && (
            <TaskAttachments workspaceId={workspaceId} taskKey={effectiveAttachmentKey} />
          )}

          {/* Bottom controls: Assignee + Quick actions */}
          {(members.length > 0 || onPlan || (!isCompleted && (onReminder || onPing))) && (
            <div className="space-y-2.5 border-t border-[#324a52] pt-4">
              {members.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Виконавець
                  </p>
                  <OptionPicker
                    label="Виконавець"
                    className="w-full"
                    value={assigneeId ?? ''}
                    onChange={(value) => setAssigneeId(value || null)}
                    options={[
                      { value: '', label: 'Без виконавця' },
                      ...members.map((m) => ({
                        value: m.uid,
                        label: m.displayName,
                        avatar: m.photoURL,
                        person: true,
                      })),
                    ]}
                  />
                </div>
              )}

              {(onPlan || (!isCompleted && (onReminder || onPing))) && (
                <div className="flex flex-wrap gap-2">
                  {onPlan && (
                    <button
                      type="button"
                      onClick={onPlan}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#3e5a63] bg-[#263940] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/50 hover:text-white"
                    >
                      <CalendarDays className="h-3.5 w-3.5 text-teal-300" />
                      Запланувати
                    </button>
                  )}
                  {!isCompleted && onReminder && (
                    <button
                      type="button"
                      onClick={onReminder}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#3e5a63] bg-[#263940] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-indigo-400/50 hover:text-white"
                    >
                      <Bell className="h-3.5 w-3.5 text-indigo-300" />
                      Нагадування
                    </button>
                  )}
                  {!isCompleted && onPing && (
                    <button
                      type="button"
                      onClick={onPing}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/20"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      Надіслати push
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}
