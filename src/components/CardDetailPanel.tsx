import { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  CheckSquare,
  Copy,
  Edit3,
  ExternalLink,
  ImagePlus,
  Link2,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  compressImageToDataUrl,
  formatTimestamp,
  sanitizeHtml,
} from '../lib/clipboard';
import { computeCardStats, createId, getSubtreeIds } from '../lib/tree';
import type { CardItem } from '../types/card';

interface CardDetailPanelProps {
  card: CardItem;
  allCards: CardItem[];
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<CardItem>) => void;
  onAddChild: (parentId: string) => void;
  onDelete: (id: string, mode: 'subtree' | 'reparent') => void;
  onSelectCard: (id: string) => void;
}

export function CardDetailPanel({
  card,
  allCards,
  onClose,
  onUpdate,
  onAddChild,
  onDelete,
  onSelectCard,
}: CardDetailPanelProps) {
  const [isEditingContent, setIsEditingContent] = useState(false);
  const [newTodoText, setNewTodoText] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [copiedFlag, setCopiedFlag] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stats = computeCardStats(card);
  const childCards = allCards.filter((c) => c.parentId === card.id);
  const subtreeIds = getSubtreeIds(allCards, card.id);
  const availableParents = allCards.filter((c) => !subtreeIds.has(c.id));

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(card.contentMarkdown || card.title);
      setCopiedFlag(true);
      setTimeout(() => setCopiedFlag(false), 1800);
    } catch {
      // Ignore clipboard permission errors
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

  const handleToggleTodo = (todoId: string) => {
    onUpdate(card.id, {
      todos: card.todos.map((t) =>
        t.id === todoId ? { ...t, isCompleted: !t.isCompleted } : t,
      ),
    });
  };

  const handleDeleteTodo = (todoId: string) => {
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
    <aside className="fixed inset-0 z-40 flex h-full w-full flex-col bg-[#0f131b] md:static md:w-[370px] md:shrink-0 md:border-l md:border-[#262d3d] xl:w-[410px]">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-[#262d3d] px-4 py-3">
        <div className="min-w-0 flex-1">
          <input
            type="text"
            value={card.title}
            onChange={(e) => onUpdate(card.id, { title: e.target.value })}
            className="w-full bg-transparent text-base font-semibold text-white outline-none placeholder-slate-500"
            placeholder="Назва карточки"
          />
          <p className="mt-0.5 text-[11px] text-slate-500">
            Скопійовано: {formatTimestamp(card.copiedAt)}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleCopyMarkdown}
            title="Копіювати Markdown"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-[#161b26] hover:text-white"
          >
            {copiedFlag ? (
              <Check className="h-4 w-4 text-emerald-400" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            title="Видалити карточку"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Закрити панель"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-[#161b26] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
        {/* Parent selector */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">Батьківська гілка:</span>
          <select
            value={card.parentId ?? ''}
            onChange={(e) =>
              onUpdate(card.id, {
                parentId: e.target.value ? e.target.value : null,
                position: undefined,
              })
            }
            className="max-w-[200px] rounded-lg border border-[#262d3d] bg-[#161b26] px-2 py-1 text-xs text-slate-200 outline-none focus:border-indigo-500/60"
          >
            <option value="">Корінь дерева</option>
            {availableParents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>

        {/* Content section */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Текст і розмітка
            </h4>
            <button
              type="button"
              onClick={() => setIsEditingContent((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-indigo-400 transition hover:bg-indigo-500/10"
            >
              <Edit3 className="h-3 w-3" />
              {isEditingContent ? 'Перегляд' : 'Редагувати'}
            </button>
          </div>

          {isEditingContent ? (
            <textarea
              value={card.contentMarkdown}
              onChange={(e) =>
                onUpdate(card.id, {
                  contentMarkdown: e.target.value,
                  contentHtml: '',
                })
              }
              rows={8}
              placeholder="Встав або напиши текст у форматі Markdown..."
              className="w-full rounded-xl border border-[#262d3d] bg-[#161b26] p-3 font-mono text-xs leading-relaxed text-slate-200 outline-none focus:border-indigo-500/60"
            />
          ) : (
            <div className="markdown-card prose prose-invert prose-sm max-w-none rounded-xl border border-[#262d3d] bg-[#161b26]/70 p-3.5 text-slate-200">
              {card.contentHtml ? (
                <div
                  dangerouslySetInnerHTML={{
                    __html: sanitizeHtml(card.contentHtml),
                  }}
                />
              ) : card.contentMarkdown ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {card.contentMarkdown}
                </ReactMarkdown>
              ) : (
                <p className="text-xs italic text-slate-500">
                  Порожня карточка. Натисни «Редагувати», щоб додати текст.
                </p>
              )}
            </div>
          )}
        </section>

        {/* To-Do checklist section */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              To-Do задачі ({stats.completed}/{stats.total})
            </h4>
            {stats.total > 0 && (
              <span className="text-[11px] font-semibold text-emerald-400">
                {stats.percent}%
              </span>
            )}
          </div>

          {stats.total > 0 && (
            <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#262d3d]">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${stats.percent}%` }}
              />
            </div>
          )}

          <div className="space-y-1.5">
            {card.todos.map((todo) => (
              <div
                key={todo.id}
                className="group flex items-center gap-2 rounded-lg border border-[#262d3d]/70 bg-[#161b26] px-2.5 py-2 text-xs transition hover:border-[#364056]"
              >
                <button
                  type="button"
                  onClick={() => handleToggleTodo(todo.id)}
                  className="shrink-0 text-slate-400 transition hover:text-emerald-400"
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
                <button
                  type="button"
                  onClick={() => handleDeleteTodo(todo.id)}
                  className="hidden text-slate-500 transition hover:text-rose-400 group-hover:block"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddTodo} className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={newTodoText}
              onChange={(e) => setNewTodoText(e.target.value)}
              placeholder="Додати задачу..."
              className="h-8 min-w-0 flex-1 rounded-lg border border-[#262d3d] bg-[#161b26] px-2.5 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500/60"
            />
            <button
              type="submit"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white transition hover:bg-indigo-500"
              title="Додати задачу"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
        </section>

        {/* Links section */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Посилання ({card.links.length})
            </h4>
            <button
              type="button"
              onClick={() => setShowLinkForm((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-indigo-400 transition hover:bg-indigo-500/10"
            >
              <Plus className="h-3 w-3" />
              Додати
            </button>
          </div>

          {showLinkForm && (
            <form
              onSubmit={handleAddLink}
              className="mb-2 space-y-1.5 rounded-lg border border-[#262d3d] bg-[#161b26] p-2.5"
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

          <div className="flex flex-wrap gap-1.5">
            {card.links.map((link) => (
              <div
                key={link.id}
                className="group inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#262d3d] bg-[#161b26] px-2.5 py-1.5 text-xs text-slate-200"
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
        </section>

        {/* Images section */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Зображення ({card.images.length})
            </h4>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-indigo-400 transition hover:bg-indigo-500/10"
            >
              <ImagePlus className="h-3 w-3" />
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

          {card.images.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {card.images.map((img) => (
                <div
                  key={img.id}
                  className="group relative overflow-hidden rounded-lg border border-[#262d3d] bg-[#161b26]"
                >
                  <img
                    src={img.dataUrl}
                    alt={img.name ?? 'Вкладення'}
                    onClick={() => setLightboxImage(img.dataUrl)}
                    className="h-24 w-full cursor-pointer object-cover transition group-hover:scale-105"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteImage(img.id)}
                    className="absolute right-1.5 top-1.5 rounded-full bg-black/70 p-1 text-slate-200 opacity-0 transition hover:bg-rose-600 group-hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Child cards quick list */}
        {childCards.length > 0 && (
          <section>
            <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Дочірні карточки ({childCards.length})
            </h4>
            <div className="space-y-1.5">
              {childCards.map((child) => {
                const cStats = computeCardStats(child);
                return (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => onSelectCard(child.id)}
                    className="flex w-full items-center justify-between rounded-lg border border-[#262d3d] bg-[#161b26] px-2.5 py-2 text-left text-xs text-slate-200 transition hover:border-indigo-500/50"
                  >
                    <span className="truncate">{child.title}</span>
                    {cStats.total > 0 && (
                      <span className="ml-2 shrink-0 text-[10px] text-emerald-400">
                        {cStats.completed}/{cStats.total}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Footer action */}
      <div className="border-t border-[#262d3d] p-3">
        <button
          type="button"
          onClick={() => onAddChild(card.id)}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Додати дочірню карточку
        </button>
      </div>

      {/* Delete confirmation modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-[#262d3d] bg-[#161b26] p-5 shadow-2xl">
            <h3 className="text-sm font-semibold text-white">
              Видалити карточку «{card.title}»?
            </h3>
            <p className="mt-1.5 text-xs text-slate-400">
              {childCards.length > 0
                ? `У цієї карточки є ${childCards.length} дочірн. елементів. Обери, що з ними зробити:`
                : 'Цю дію неможливо скасувати.'}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              {childCards.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(card.id, 'reparent');
                      setShowDeleteConfirm(false);
                    }}
                    className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500"
                  >
                    Видалити лише цю (підняти дітей вище)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(card.id, 'subtree');
                      setShowDeleteConfirm(false);
                    }}
                    className="rounded-lg bg-rose-600/90 px-3 py-2 text-xs font-medium text-white hover:bg-rose-500"
                  >
                    Видалити всю гілку разом із дітьми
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <img
            src={lightboxImage}
            alt="Перегляд зображення"
            className="max-h-[90vh] max-w-[90vw] rounded-xl border border-[#262d3d] object-contain"
          />
        </div>
      )}
    </aside>
  );
}
