import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  Clock,
  FileText,
  Pencil,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { CardItem, WorkspaceMember } from '../../types/card';
import { formatCreatedAt } from '../../lib/createdDates';
import { Modal } from '../ui/Modal';
import { OptionPicker } from '../ui/OptionPicker';
import { TaskText, taskTextParts } from '../ui/TaskText';
import { TaskAttachments } from './TaskAttachments';

export interface TaskDetailModalProps {
  accentColor?: string | null;
  text: string;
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

export function TaskDetailModal({
  accentColor,
  text: initialText,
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
  const [isCompleted, setIsCompleted] = useState(initialCompleted);
  const [noteId, setNoteId] = useState<string | null>(initialNoteId);
  const [assigneeId, setAssigneeId] = useState<string | null>(initialAssigneeId);
  const [isEditingText, setIsEditingText] = useState(false);

  useEffect(() => {
    setText(initialText);
    setIsCompleted(initialCompleted);
    setNoteId(initialNoteId);
    setAssigneeId(initialAssigneeId);
    setIsEditingText(false);
  }, [initialText, initialCompleted, initialNoteId, initialAssigneeId]);

  const trimmed = text.trim();
  const hasLinks = taskTextParts(text).some((part) => part.href);
  const isDirty =
    trimmed !== initialText.trim() ||
    isCompleted !== initialCompleted ||
    (canChangeNote && noteId !== initialNoteId) ||
    assigneeId !== initialAssigneeId;

  const submit = (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!trimmed || busy) return;
    void onSave({
      text: trimmed,
      isCompleted,
      ...(canChangeNote ? { noteId } : {}),
      assigneeId,
    });
  };

  const resolvedNoteTitle =
    noteTitle ?? (noteId ? cards.find((c) => c.id === noteId)?.title : undefined);

  return (
    <Modal
      accentColor={accentColor}
      onClose={onClose}
      ariaLabel="Деталі задачі"
      zIndexClass="z-[110]"
      panelClassName="max-h-[90dvh] w-full max-w-lg overflow-hidden rounded-2xl border border-[#39545a] bg-[#1e2f35] shadow-2xl flex flex-col"
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#324a52] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <h2 className="text-base font-semibold text-white">Деталі задачі</h2>
          <button
            type="button"
            aria-pressed={isCompleted}
            onClick={() => setIsCompleted((prev) => !prev)}
            className={`inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
              isCompleted
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-[#3e5a63] bg-[#263940] text-slate-300 hover:border-teal-400/50 hover:text-white'
            }`}
          >
            {isCompleted && <Check className="h-3 w-3" />}
            {isCompleted ? 'Виконано' : 'Активна'}
          </button>
        </div>
        <button
          type="button"
          aria-label="Закрити"
          onClick={onClose}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-[#324a52] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable body */}
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Task text card */}
          <div className="rounded-xl border border-[#324a52] bg-[#162328] p-3.5 transition-colors focus-within:border-teal-500/60">
            {isEditingText ? (
              <>
                <textarea
                  autoFocus
                  rows={3}
                  aria-label="Текст задачі"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.stopPropagation();
                      setIsEditingText(false);
                    }
                  }}
                  className="w-full resize-y bg-transparent text-sm leading-relaxed text-slate-100 outline-none placeholder:text-slate-500"
                  placeholder="Опишіть задачу..."
                />
                {hasLinks && (
                  <p className="mt-2 whitespace-pre-wrap break-words border-t border-[#263b42] pt-2 text-xs text-slate-300">
                    <TaskText text={text} />
                  </p>
                )}
              </>
            ) : (
              <div className="flex items-start gap-2.5">
                <p
                  onClick={() => setIsEditingText(true)}
                  className={`min-w-0 flex-1 cursor-text whitespace-pre-wrap break-words text-[15px] leading-relaxed ${
                    isCompleted ? 'text-slate-400 line-through' : 'text-slate-100'
                  }`}
                >
                  <TaskText text={text} />
                </p>
                <button
                  type="button"
                  aria-label="Редагувати текст"
                  title="Редагувати текст"
                  onClick={() => setIsEditingText(true)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-[#263940] hover:text-teal-200"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Meta badges */}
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
                  {plannedDate}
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

          {/* Assignee + Quick actions */}
          <div className="space-y-2.5">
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

          {/* Attachments */}
          {workspaceId && attachmentKey && (
            <div className="border-t border-[#324a52] pt-3">
              <TaskAttachments workspaceId={workspaceId} taskKey={attachmentKey} />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#324a52] bg-[#19282d] px-5 py-3">
          <div>
            {onDelete && (
              <button
                type="button"
                disabled={busy}
                onClick={onDelete}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/15 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Видалити
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={busy || !trimmed || !isDirty}
            className="h-9 rounded-lg bg-teal-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-teal-500 disabled:cursor-not-allowed disabled:bg-[#2a4149] disabled:text-slate-500"
          >
            Зберегти
          </button>
        </div>
      </form>
    </Modal>
  );
}
