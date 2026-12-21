import { useEffect, useMemo, useRef, useState } from 'react';
import { loadReminders, removeReminder } from '../lib/reminders';
import { ReminderDialog } from './ReminderDialog';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Copy,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  ImagePlus,
  Link2,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  compressImageToDataUrl,
  formatShortTimestamp,
  formatTimestamp,
  sanitizeHtml,
  stripMarkdownPreview,
} from '../lib/clipboard';
import {
  computeCardStats,
  countDirectChildren,
  createId,
  getAncestorsPath,
  getSubtreeIds,
} from '../lib/tree';
import type { CardItem } from '../types/card';
import { PasteTextButton } from './PasteTextButton';

interface CardDetailPanelProps {
  card: CardItem;
  userId: string | null;
  workspaceName: string;
  workspaceCards: CardItem[];
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<CardItem>) => void;
  onAddChild: (parentId: string) => void;
  onDelete: (id: string, mode: 'subtree' | 'reparent') => void;
  onSelectCard: (id: string) => void;
}

export function CardDetailPanel({
  card,
  userId,
  workspaceName,
  workspaceCards,
  onClose,
  onUpdate,
  onAddChild,
  onDelete,
  onSelectCard,
}: CardDetailPanelProps) {
  const [isEditingContent, setIsEditingContent] = useState(true);
  const [draftContent, setDraftContent] = useState(card.contentMarkdown);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const [reminderError, setReminderError] = useState('');
  const [reminderTodoId, setReminderTodoId] = useState<string | null>(null);
  const [reminders, setReminders] = useState<Record<string, number>>({});
  const [reminderVersion, setReminderVersion] = useState(0);
  useEffect(() => {
    if (!userId || !import.meta.env.VITE_PUSH_API_URL) return;
    let cancelled = false;
    void loadReminders(card.id).then((next) => { if (!cancelled) setReminders(next); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [userId, card.id, reminderVersion]);
  const [newTodoText, setNewTodoText] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [copiedFlag, setCopiedFlag] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => computeCardStats(card), [card]);
  const breadcrumbs = useMemo(
    () => getAncestorsPath(workspaceCards, card.id),
    [workspaceCards, card.id],
  );
  const childCards = useMemo(
    () =>
      workspaceCards
        .filter((c) => c.parentId === card.id)
        .sort((a, b) => a.order - b.order || a.copiedAt.localeCompare(b.copiedAt)),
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

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(card.contentMarkdown || card.title);
      setCopiedFlag(true);
      setTimeout(() => setCopiedFlag(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newTodoText.trim();
    if (!text) return;
    onUpdate(card.id, {
      todos: [...card.todos, { id: createId(), text, isCompleted: false }],
    });
    setNewTodoText('');
  };

  const clearTodoReminder = (todoId: string) => {
    if (!userId || !import.meta.env.VITE_PUSH_API_URL) return;
    void removeReminder(userId, card.id, todoId).then(() => setReminderVersion((v) => v + 1))
      .catch(() => { setReminderError('Не вдалося скасувати нагадування. Спробуй ще раз.'); });
  };

  const handleToggleTodo = (todoId: string) => {
    if (!card.todos.find((todo) => todo.id === todoId)?.isCompleted) clearTodoReminder(todoId);
    onUpdate(card.id, {
      todos: card.todos.map((t) =>
        t.id === todoId ? { ...t, isCompleted: !t.isCompleted } : t,
      ),
    });
  };

  const handleDeleteTodo = (todoId: string) => {
    clearTodoReminder(todoId);
    onUpdate(card.id, {
      todos: card.todos.filter((t) => t.id !== todoId),
    });
  };

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = newLinkUrl.trim();
    if (!rawUrl) return;
    const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    onUpdate(card.id, {
      links: [
        ...card.links,
        { id: createId(), url, label: newLinkLabel.trim() || undefined },
      ],
    });
    setNewLinkUrl('');
    setNewLinkLabel('');
    setShowLinkForm(false);
  };

  const handleDeleteLink = (linkId: string) => {
    onUpdate(card.id, {
      links: card.links.filter((l) => l.id !== linkId),
    });
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onUpdate(card.id, {
        images: [
          ...card.images,
          { id: createId(), dataUrl, name: file.name },
        ],
      });
    } catch {
      // ignore invalid file
    } finally {
      e.target.value = '';
    }
  };

  const handleDeleteImage = (imgId: string) => {
    onUpdate(card.id, {
      images: card.images.filter((img) => img.id !== imgId),
    });
  };

  return (
    <>
      {reminderTodoId && card.todos.find((todo) => todo.id === reminderTodoId) && (
        <ReminderDialog userId={userId} cardId={card.id} workspaceId={card.workspaceId}
          todoId={reminderTodoId} text={card.todos.find((todo) => todo.id === reminderTodoId)!.text}
          dueAt={reminders[reminderTodoId]} onClose={() => { setReminderTodoId(null); setReminderVersion((v) => v + 1); }} />
      )}
    <div className="flex h-full w-full flex-col bg-[#0d1017]">
      {/* Page navigation bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#262d3d] bg-[#0f131b] px-4 py-2.5 md:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#262d3d] bg-[#161b26] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-indigo-500/50 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            До полотна
          </button>

          {/* Breadcrumbs */}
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

        <div className="flex shrink-0 items-center gap-1.5">
          <select
            value={card.parentId ?? ''}
            onChange={(e) =>
              onUpdate(card.id, {
                parentId: e.target.value ? e.target.value : null,
                position: undefined,
              })
            }
            title="Батьківська сторінка"
            className="hidden h-8 max-w-[170px] rounded-lg border border-[#262d3d] bg-[#161b26] px-2 text-xs text-slate-300 outline-none focus:border-indigo-500/60 md:block"
          >
            <option value="">Корінь полотна</option>
            {availableParents.map((p) => (
              <option key={p.id} value={p.id}>
                ↳ {p.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            title="Копіювати Markdown"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#262d3d] bg-[#161b26] px-2.5 text-xs text-slate-300 transition-colors hover:border-indigo-500/50 hover:text-white"
          >
            {copiedFlag ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden sm:inline text-emerald-400">Скопійовано</span>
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
            onClick={() => setShowDeleteConfirm(true)}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-500"
          >
            <Trash2 className="h-4 w-4" />
            Видалити карточку
          </button>
        </div>
      </div>

      {/* Main full-page scrollable document */}
      <div className="flex-1 overflow-y-auto px-4 py-6 md:px-10 md:py-8">
        <div className="mx-auto max-w-4xl space-y-7">
          {/* Document Header */}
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

          {/* Content (Markdown / Preserved HTML) */}
          <section>
            <div className="mb-2.5 flex items-center justify-between">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Вміст сторінки
              </h4>
              <div className="flex items-center gap-2">
                {isEditingContent && (
                  <PasteTextButton
                    onText={(text) => {
                      const input = contentRef.current;
                      if (!input) return;
                      const start = input.selectionStart;
                      const end = input.selectionEnd;
                      setDraftContent((previous) => previous.slice(0, start) + text + previous.slice(end));
                      input.focus();
                      requestAnimationFrame(() => input.setSelectionRange(start + text.length, start + text.length));
                    }}
                    onFallback={() => contentRef.current?.focus()}
                  />
                )}
              <button
                type="button"
                onClick={() => setIsEditingContent((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-indigo-400 transition-colors hover:bg-indigo-500/10"
              >
                <Edit3 className="h-3.5 w-3.5" />
                {isEditingContent ? 'Перегляд' : 'Редагувати текст'}
              </button>
              </div>
            </div>

            {isEditingContent ? (
              <textarea
                ref={contentRef}
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                onBlur={() => {
                  if (draftContent !== card.contentMarkdown) {
                    onUpdate(card.id, { contentMarkdown: draftContent, contentHtml: '' });
                  }
                }}
                rows={12}
                placeholder="Встав або напиши текст у форматі Markdown..."
                className="w-full rounded-2xl border border-[#262d3d] bg-[#161b26] p-4 font-mono text-base leading-relaxed text-slate-200 outline-none focus:border-indigo-500/60"
              />
            ) : (
              <div
                onClick={(event) => {
                  if (!(event.target as HTMLElement).closest('a')) setIsEditingContent(true);
                }}
                className="markdown-card prose prose-invert prose-sm md:prose-base max-w-none cursor-text rounded-2xl border border-[#262d3d] bg-[#161b26]/70 p-5 text-slate-200 md:p-6"
              >
                {card.contentHtml && draftContent === card.contentMarkdown ? (
                  <div
                    dangerouslySetInnerHTML={{
                      __html: sanitizeHtml(card.contentHtml),
                    }}
                  />
                ) : draftContent ? (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {draftContent}
                  </ReactMarkdown>
                ) : (
                  <p className="text-sm italic text-slate-500">
                    Натисни тут, щоб додати нотатки.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* To-Do + Links/Images in clean responsive 2-col grid on desktop */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* To-Do checklist */}
            <section className="rounded-2xl border border-[#262d3d] bg-[#121620] p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  To-Do задачі ({stats.completed}/{stats.total})
                </h4>
                {stats.total > 0 && (
                  <span className="text-xs font-semibold text-emerald-400">
                    {stats.percent}%
                  </span>
                )}
              </div>

              {stats.total > 0 && (
                <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-[#262d3d]">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${stats.percent}%` }}
                  />
                </div>
              )}

              {reminderError && <p role="alert" className="text-xs text-rose-400">{reminderError}</p>}
              <div className="space-y-1.5">
                {card.todos.map((todo) => (
                  <div
                    key={todo.id}
                    className="group flex items-center gap-2.5 rounded-lg border border-[#262d3d]/70 bg-[#161b26] px-3 py-2 text-xs transition-colors hover:border-[#364056]"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleTodo(todo.id)}
                      className="shrink-0 text-slate-400 transition-colors hover:text-emerald-400"
                    >
                      {todo.isCompleted ? (
                        <CheckSquare className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                    <span
                      onClick={() => handleToggleTodo(todo.id)}
                      className={`min-w-0 flex-1 cursor-pointer select-none ${
                        todo.isCompleted
                          ? 'text-slate-500 line-through'
                          : 'text-slate-200'
                      }`}
                    >
                      {todo.text}
                    </span>
                    {!todo.isCompleted && (
                      <button type="button" title="Запланувати нагадування" aria-label="Запланувати нагадування"
                        onClick={() => setReminderTodoId(todo.id)}
                        className={reminders[todo.id] ? 'text-amber-400' : 'text-slate-400 hover:text-indigo-300'}>
                        <Bell className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteTodo(todo.id)}
                      className="hidden text-slate-500 transition-colors hover:text-rose-400 group-hover:block"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddTodo} className="mt-2.5 flex gap-1.5">
                <input
                  type="text"
                  value={newTodoText}
                  onChange={(e) => setNewTodoText(e.target.value)}
                  placeholder="Додати задачу..."
                  className="h-9 min-w-0 flex-1 rounded-lg border border-[#262d3d] bg-[#161b26] px-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500/60"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white transition-colors hover:bg-indigo-500"
                  title="Додати задачу"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </form>
            </section>

            {/* Links & Images */}
            <div className="space-y-4">
              {/* Links */}
              <section className="rounded-2xl border border-[#262d3d] bg-[#121620] p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Посилання ({card.links.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowLinkForm((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-indigo-400 hover:bg-indigo-500/10"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Додати
                  </button>
                </div>

                {showLinkForm && (
                  <form
                    onSubmit={handleAddLink}
                    className="mb-2.5 space-y-1.5 rounded-lg border border-[#262d3d] bg-[#161b26] p-2.5"
                  >
                    <input
                      type="text"
                      value={newLinkUrl}
                      onChange={(e) => setNewLinkUrl(e.target.value)}
                      placeholder="https://..."
                      className="h-8 w-full rounded-md border border-[#262d3d] bg-[#0f131b] px-2.5 text-xs text-slate-100 outline-none focus:border-indigo-500/60"
                    />
                    <input
                      type="text"
                      value={newLinkLabel}
                      onChange={(e) => setNewLinkLabel(e.target.value)}
                      placeholder="Назва (необов'язково)"
                      className="h-8 w-full rounded-md border border-[#262d3d] bg-[#0f131b] px-2.5 text-xs text-slate-100 outline-none focus:border-indigo-500/60"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowLinkForm(false)}
                        className="rounded-md px-2.5 py-1 text-[11px] text-slate-400 hover:text-slate-200"
                      >
                        Скасувати
                      </button>
                      <button
                        type="submit"
                        className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-500"
                      >
                        Зберегти
                      </button>
                    </div>
                  </form>
                )}

                {card.links.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {card.links.map((link) => (
                      <div
                        key={link.id}
                        className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#262d3d] bg-[#161b26] px-2.5 py-1.5 text-xs text-slate-200"
                      >
                        <Link2 className="h-3 w-3 shrink-0 text-indigo-400" />
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="truncate hover:text-indigo-300"
                        >
                          {link.label || link.url.replace(/^https?:\/\//, '')}
                        </a>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0 text-slate-500" />
                        <button
                          type="button"
                          onClick={() => handleDeleteLink(link.id)}
                          className="ml-0.5 text-slate-500 hover:text-rose-400"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Немає прикріплених посилань.</p>
                )}
              </section>

              {/* Images */}
              <section className="rounded-2xl border border-[#262d3d] bg-[#121620] p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Зображення ({card.images.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-indigo-400 hover:bg-indigo-500/10"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Завантажити
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageFile}
                  />
                </div>

                {card.images.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {card.images.map((img) => (
                      <div
                        key={img.id}
                        className="group relative overflow-hidden rounded-lg border border-[#262d3d] bg-[#161b26]"
                      >
                        <img
                          src={img.dataUrl}
                          alt={img.name ?? 'Вкладення'}
                          onClick={() => setLightboxImage(img.dataUrl)}
                          className="h-24 w-full cursor-pointer object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteImage(img.id)}
                          className="absolute right-1.5 top-1.5 rounded-full bg-black/75 p-1 text-slate-200 opacity-0 transition-opacity hover:bg-rose-600 group-hover:opacity-100"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Немає прикріплених зображень.</p>
                )}
              </section>
            </div>
          </div>

          {/* Horizontal row of linked child cards below the page */}
          <section className="border-t border-[#262d3d] pt-6">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Пов&apos;язані сторінки ({childCards.length})
              </h4>
              <button
                type="button"
                onClick={() => onAddChild(card.id)}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-indigo-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Додати підсторінку
              </button>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-3">
              {childCards.map((child) => {
                const cStats = computeCardStats(child);
                const subCount = countDirectChildren(workspaceCards, child.id);
                return (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => onSelectCard(child.id)}
                    className="flex w-64 shrink-0 flex-col justify-between rounded-xl border border-[#262d3d] bg-[#161b26] p-3.5 text-left transition-colors hover:border-indigo-500/60 hover:bg-[#1a2030]"
                  >
                    <div>
                      <div className="mb-1.5 flex items-start justify-between gap-2">
                        <h5 className="line-clamp-1 text-sm font-semibold text-slate-100">
                          {child.title}
                        </h5>
                        {cStats.total > 0 && (
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                              cStats.completed === cStats.total
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-indigo-500/15 text-indigo-300'
                            }`}
                          >
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            {cStats.completed}/{cStats.total}
                          </span>
                        )}
                      </div>
                      <p className="mb-3 line-clamp-2 text-xs leading-relaxed text-slate-400">
                        {stripMarkdownPreview(child.contentMarkdown, 88)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{formatShortTimestamp(child.copiedAt)}</span>
                      <div className="flex items-center gap-2">
                        {child.links.length > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            <Link2 className="h-3 w-3" />
                            {child.links.length}
                          </span>
                        )}
                        {child.images.length > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            <ImageIcon className="h-3 w-3" />
                            {child.images.length}
                          </span>
                        )}
                        {subCount > 0 && (
                          <span className="rounded bg-[#1f2635] px-1.5 py-0.5 text-[10px] text-indigo-300">
                            +{subCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* Quick add child card tile */}
              <button
                type="button"
                onClick={() => onAddChild(card.id)}
                className="flex min-h-[120px] w-52 shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#262d3d] bg-[#121620]/60 p-4 text-xs font-medium text-slate-400 transition-colors hover:border-indigo-500/60 hover:bg-[#161b26] hover:text-indigo-300"
              >
                <Plus className="h-5 w-5 text-indigo-400" />
                Нова пов&apos;язана сторінка
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Delete confirmation modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#262d3d] bg-[#161b26] p-5 shadow-2xl">
            <h3 className="text-sm font-semibold text-white">
              Видалити сторінку «{card.title}»?
            </h3>
            <p className="mt-1.5 text-xs text-slate-400">
              {childCards.length > 0
                ? `У цієї сторінки є ${childCards.length} дочірніх карточок. Видалення всіх зв’язків також видалить усі дочірні карточки. Цю дію неможливо скасувати.`
                : 'Карточку та її зв’язки буде видалено. Цю дію неможливо скасувати.'}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              {childCards.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(card.id, 'subtree');
                      setShowDeleteConfirm(false);
                    }}
                    className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-500"
                  >
                    Видалити карточку з усією гілкою
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(card.id, 'reparent');
                      setShowDeleteConfirm(false);
                    }}
                    className="rounded-lg border border-[#262d3d] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-[#1f2635]"
                  >
                    Видалити лише цю, залишивши дочірні
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(card.id, 'reparent');
                    setShowDeleteConfirm(false);
                  }}
                  className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-medium text-white hover:bg-rose-500"
                >
                  Видалити
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="rounded-lg border border-[#262d3d] px-3 py-2 text-xs text-slate-300 hover:bg-[#1f2635]"
              >
                Скасувати
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image lightbox */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <img
            src={lightboxImage}
            alt="Перегляд зображення"
            className="max-h-[90vh] max-w-[90vw] rounded-xl border border-[#262d3d] object-contain"
          />
        </div>
      )}
    </div>
    </>
  );
}
