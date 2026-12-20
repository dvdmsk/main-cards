import { useEffect, useRef, useState } from 'react';
import { ClipboardPaste, X } from 'lucide-react';
import { parsePastedPayload } from '../lib/clipboard';
import type { CardItem } from '../types/card';

interface PasteModalProps {
  open: boolean;
  defaultParentId: string | null;
  cards: CardItem[];
  onClose: () => void;
  onSave: (payload: {
    parentId: string | null;
    title: string;
    contentMarkdown: string;
    contentHtml: string;
  }) => void;
}

export function PasteModal({
  open,
  defaultParentId,
  cards,
  onClose,
  onSave,
}: PasteModalProps) {
  const [parentId, setParentId] = useState<string>(defaultParentId ?? '');
  const [title, setTitle] = useState('');
  const [markdown, setMarkdown] = useState('');
  const [html, setHtml] = useState('');
  const pasteBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setParentId(defaultParentId ?? '');
      setTitle('');
      setMarkdown('');
      setHtml('');
      setTimeout(() => pasteBoxRef.current?.focus(), 60);
    }
  }, [open, defaultParentId]);

  if (!open) return null;

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const rawHtml = e.clipboardData.getData('text/html');
    const rawText = e.clipboardData.getData('text/plain');
    const parsed = parsePastedPayload(rawHtml, rawText);
    setTitle((prev) => prev || parsed.title);
    setMarkdown(parsed.contentMarkdown);
    setHtml(parsed.contentHtml);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !markdown.trim()) return;
    onSave({
      parentId: parentId || null,
      title: title.trim() || 'Збережена відповідь',
      contentMarkdown: markdown,
      contentHtml: html,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-2xl border border-[#262d3d] bg-[#161b26] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardPaste className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-white">
              Вставити відповідь з AI-чату
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-[#1f2635] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Куди додати в дереві
            </label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#262d3d] bg-[#0f131b] px-3 text-xs text-slate-100 outline-none focus:border-indigo-500/60"
            >
              <option value="">Корінь дерева</option>
              {cards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Зона швидкої вставки (натисни Ctrl+V / Cmd+V)
            </label>
            <div
              ref={pasteBoxRef}
              tabIndex={0}
              onPaste={handlePaste}
              className="flex min-h-[76px] cursor-text flex-col items-center justify-center rounded-xl border border-dashed border-indigo-500/40 bg-[#0f131b] px-4 py-3 text-center text-xs text-slate-400 outline-none transition focus:border-indigo-400"
            >
              {html || markdown ? (
                <span className="font-medium text-emerald-400">
                  ✓ Розмітку збережено ({html ? 'HTML + Markdown' : 'Markdown'})
                </span>
              ) : (
                <span>
                  Клікни сюди і натисни{' '}
                  <kbd className="rounded bg-[#1f2635] px-1.5 py-0.5 text-[10px] text-slate-200">
                    Ctrl+V
                  </kbd>{' '}
                  — таблиці, списки, заголовки і код збережуться 1-в-1
                </span>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Заголовок
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Автоматично підставиться з першого рядка"
              className="h-9 w-full rounded-lg border border-[#262d3d] bg-[#0f131b] px-3 text-xs text-slate-100 outline-none focus:border-indigo-500/60"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Текст / Markdown
            </label>
            <textarea
              value={markdown}
              onChange={(e) => {
                setMarkdown(e.target.value);
                setHtml('');
              }}
              rows={5}
              placeholder="Або просто встав сирий Markdown сюди..."
              className="w-full rounded-lg border border-[#262d3d] bg-[#0f131b] p-3 font-mono text-xs text-slate-200 outline-none focus:border-indigo-500/60"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#262d3d] px-3.5 py-2 text-xs text-slate-300 hover:bg-[#1f2635]"
          >
            Скасувати
          </button>
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            Зберегти карточку
          </button>
        </div>
      </form>
    </div>
  );
}
