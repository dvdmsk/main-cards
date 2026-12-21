import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { compressImageToDataUrl, parsePastedPayload } from '../lib/clipboard';
import { createId } from '../lib/tree';
import type { CardImage, CardItem, Workspace } from '../types/card';
import type { ParsedClipboard } from '../lib/clipboard';
import { PasteTextButton } from './PasteTextButton';

interface PasteModalProps {
  open: boolean;
  defaultParentId: string | null;
  cards: CardItem[];
  workspaces: Workspace[];
  defaultWorkspaceId: string;
  clipboardMode: boolean;
  readingClipboard: boolean;
  onManualPaste: () => void;
  clipboardPayload: ParsedClipboard | null;
  onClose: () => void;
  onSave: (payload: {
    workspaceId: string;
    parentId: string | null;
    title: string;
    contentMarkdown: string;
    contentHtml: string;
    images?: CardImage[];
  }) => Promise<void>;
}

export function PasteModal({
  open, defaultParentId, cards, workspaces, defaultWorkspaceId,
  clipboardMode, readingClipboard, onManualPaste, clipboardPayload, onClose, onSave,
}: PasteModalProps) {
  const [workspaceId, setWorkspaceId] = useState(defaultWorkspaceId);
  const [parentId, setParentId] = useState(defaultParentId ?? '');
  const [title, setTitle] = useState('');
  const [markdown, setMarkdown] = useState('');
  const [html, setHtml] = useState('');
  const [images, setImages] = useState<CardImage[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    setParentId(defaultParentId ?? '');
    setWorkspaceId(defaultWorkspaceId);
    setTitle(clipboardPayload?.title ?? '');
    setMarkdown(clipboardPayload?.contentMarkdown ?? '');
    setHtml(clipboardPayload?.contentHtml ?? '');
    setImages(clipboardPayload?.images ?? []);
    setError('');
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, defaultParentId, defaultWorkspaceId, clipboardPayload, onClose]);

  if (!open) return null;

  const insertText = (text: string) => {
    const input = textRef.current;
    const start = input?.selectionStart ?? markdown.length;
    const end = input?.selectionEnd ?? start;
    setMarkdown(markdown.slice(0, start) + text + markdown.slice(end));
    setHtml('');
    if (!title.trim()) setTitle(parsePastedPayload('', text).title);
    input?.focus();
    requestAnimationFrame(() => input?.setSelectionRange(start + text.length, start + text.length));
  };

  const handlePaste = async (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const image = Array.from(event.clipboardData.files).find((file) => file.type.startsWith('image/'));
    if (image) {
      event.preventDefault();
      try {
        const dataUrl = await compressImageToDataUrl(image);
        setImages((previous) => [...previous, { id: createId(), dataUrl, name: image.name }]);
        if (!title.trim()) setTitle('Зображення');
      } catch {
        setError('Не вдалося прочитати зображення.');
      }
      return;
    }
    const rawHtml = event.clipboardData.getData('text/html');
    const rawText = event.clipboardData.getData('text/plain');
    if (!rawHtml && !rawText) return;
    event.preventDefault();
    const parsed = parsePastedPayload(rawHtml, rawText);
    if (!markdown) {
      setMarkdown(parsed.contentMarkdown);
      setHtml(parsed.contentHtml);
      if (!title.trim()) setTitle(parsed.title);
    } else {
      insertText(parsed.contentMarkdown);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await onSave({
        workspaceId: clipboardMode ? workspaceId : defaultWorkspaceId,
        parentId: clipboardMode ? null : parentId || null,
        title: title.trim() || parsePastedPayload('', markdown).title || 'Нова карточка',
        contentMarkdown: markdown,
        contentHtml: html,
        images,
      });
      onClose();
    } catch {
      setError('Не вдалося зберегти карточку. Спробуй ще раз.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={clipboardMode ? 'Зберегти з буфера' : 'Нова карточка'}
        onSubmit={(event) => void handleSubmit(event)}
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-[#262d3d] bg-[#161b26] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">{clipboardMode ? 'Зберегти з буфера' : 'Нова карточка'}</h2>
          <button type="button" onClick={onClose} aria-label="Закрити" className="rounded-lg p-2 text-slate-400 hover:bg-[#1f2635]">
            <X className="h-5 w-5" />
          </button>
        </div>
        {readingClipboard && (
          <div className="mb-3 flex items-center justify-between gap-2">
            <span role="status" className="text-sm text-slate-400">Читаємо буфер обміну…</span>
            <button type="button" onClick={() => {
              onManualPaste();
              requestAnimationFrame(() => textRef.current?.focus());
            }} className="text-sm text-indigo-300 hover:text-white">
              Вставити вручну
            </button>
          </div>
        )}
        <fieldset disabled={readingClipboard} className="space-y-4">
          {clipboardMode ? (
            <fieldset>
              <legend className="mb-2 text-sm text-slate-300">Простір для збереження</legend>
              <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-[#262d3d] bg-[#0f131b] p-1">
                {workspaces.map((workspace) => (
                  <label key={workspace.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-slate-200 hover:bg-[#1f2635]">
                    <input type="radio" name="paste-workspace" value={workspace.id}
                      checked={workspaceId === workspace.id} onChange={() => setWorkspaceId(workspace.id)}
                      className="accent-indigo-500" />
                    {workspace.name}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-400">Карточку буде додано в корінь простору.</p>
              {!readingClipboard && !clipboardPayload && <p className="mt-2 text-xs text-amber-300">Буфер порожній або недоступний. Встав текст у поле нижче.</p>}
            </fieldset>
          ) : (
            <p className="text-sm text-slate-400">
              {parentId ? 'Батьківська карточка: ' + (cards.find((card) => card.id === parentId)?.title ?? '') : 'Корінь поточного простору'}
            </p>
          )}
          {images.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {images.map((image) => (
                <div key={image.id} className="relative">
                  <img src={image.dataUrl} alt={image.name ?? 'Зображення'} className="h-20 w-24 rounded-lg object-cover" />
                  <button type="button" aria-label="Прибрати зображення" onClick={() => setImages((previous) => previous.filter((item) => item.id !== image.id))}
                    className="absolute right-1 top-1 rounded bg-black/70 p-1 text-white"><X className="h-3 w-3" /></button>
                </div>
              ))}
            </div>
          )}
          <label className="block text-sm text-slate-300">
            Заголовок
            <input value={title} onChange={(event) => setTitle(event.target.value)}
              placeholder="Назва карточки"
              className="mt-1 w-full rounded-lg border border-[#262d3d] bg-[#0f131b] p-2.5 text-base text-white" />
          </label>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="new-card-content" className="text-sm text-slate-300">Текст</label>
              <PasteTextButton onText={insertText} onFallback={() => textRef.current?.focus()} />
            </div>
            <textarea id="new-card-content" ref={textRef} value={markdown}
              onChange={(event) => { setMarkdown(event.target.value); setHtml(''); }}
              onPaste={handlePaste} rows={7} placeholder="Напиши нотатки або встав текст із буфера..."
              className="w-full rounded-xl border border-[#262d3d] bg-[#0f131b] p-3 text-base text-slate-100 outline-none focus:border-indigo-500" />
          </div>
        </fieldset>
        {error && <p role="alert" className="mt-2 text-sm text-rose-400">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-slate-300">Скасувати</button>
          <button type="submit" disabled={saving || readingClipboard} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {saving ? 'Збереження…' : 'Зберегти карточку'}
          </button>
        </div>
      </form>
    </div>
  );
}
