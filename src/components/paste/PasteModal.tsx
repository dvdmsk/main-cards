import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { MarkdownContent } from '../ui/MarkdownContent';
import { ImageInsertButton } from '../ui/ImageInsertButton';
import { usePasteModalForm } from '../../hooks/usePasteModalForm';
import type { ParsedClipboard } from '../../lib/clipboard';
import type { CardImage, CardItem, Workspace } from '../../types/card';
import { Modal } from '../ui/Modal';
import { PasteTextButton } from '../ui/PasteTextButton';
import { PasteImageStrip } from './PasteImageStrip';
import { PasteWorkspaceSelector } from './PasteWorkspaceSelector';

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
  open,
  defaultParentId,
  cards,
  workspaces,
  defaultWorkspaceId,
  clipboardMode,
  readingClipboard,
  onManualPaste,
  clipboardPayload,
  onClose,
  onSave,
}: PasteModalProps) {
  const form = usePasteModalForm({
    open,
    defaultParentId,
    defaultWorkspaceId,
    clipboardMode,
    clipboardPayload,
    onClose,
    onSave,
  });

  const [preview, setPreview] = useState(false);
  useEffect(() => {
    if (open) setPreview(Boolean(clipboardMode && clipboardPayload));
  }, [open, clipboardMode, clipboardPayload]);

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!form.saving) onClose();
      }}
      ariaLabel={clipboardMode ? 'Зберегти з буфера' : 'Нова нотатка'}
      backdropClassName="bg-black/75 p-3 sm:p-5"
      panelClassName="max-h-[92dvh] w-full max-w-lg overflow-y-auto overflow-x-hidden rounded-2xl border border-[#39545a] bg-[#263940] p-4 shadow-2xl sm:p-5"
    >
      <form onSubmit={(event) => void form.handleSubmit(event)}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">
            {clipboardMode ? 'Зберегти з буфера' : 'Нова нотатка'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="rounded-lg p-2 text-slate-400 hover:bg-[#304650]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {readingClipboard && (
          <div className="mb-3 flex items-center justify-between gap-2">
            <span role="status" className="text-sm text-slate-400">
              Читаємо буфер обміну…
            </span>
            <button
              type="button"
              onClick={() => {
                onManualPaste();
                requestAnimationFrame(() => form.textRef.current?.focus({ preventScroll: true }));
              }}
              className="text-sm text-indigo-300 hover:text-white"
            >
              Вставити вручну
            </button>
          </div>
        )}
        <fieldset disabled={readingClipboard} className="min-w-0 w-full space-y-4">
          {clipboardMode ? (
            <PasteWorkspaceSelector
              workspaces={workspaces}
              selectedId={form.workspaceId}
              onSelect={form.setWorkspaceId}
              showEmptyHint={!readingClipboard && !clipboardPayload}
            />
          ) : (
            <p className="text-sm text-slate-400">
              {form.parentId
                ? 'Батьківська нотатка: ' + (cards.find((card) => card.id === form.parentId)?.title ?? '')
                : 'Головний рівень поточного розділу'}
            </p>
          )}
          <PasteImageStrip images={form.images} onRemove={form.removeImage} />
          <label className="block text-sm text-slate-300">
            Заголовок
            <input
              value={form.title}
              onChange={(event) => form.setTitle(event.target.value)}
              placeholder="Назва нотатки"
              className="mt-1 w-full rounded-lg border border-[#39545a] bg-[#1b2b33] p-2.5 text-base text-white"
            />
          </label>
          <div className="min-w-0">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm text-slate-300">Текст</span>
              <button type="button" onClick={() => setPreview(value => !value)}
                className="min-h-9 whitespace-nowrap rounded-lg px-2 text-xs text-indigo-300 hover:bg-indigo-500/15">
                {preview ? 'Редагувати' : 'Перегляд'}
              </button>
            </div>
            <div className="mb-2 grid grid-cols-2 gap-2">
              <ImageInsertButton fullWidth onFile={file => { void form.addImage(file); setPreview(false); }} />
              <PasteTextButton fullWidth onImage={file => { void form.addImage(file); setPreview(false); }} onText={text => { form.insertText(text); setPreview(false); }}
                onFallback={() => { setPreview(false); requestAnimationFrame(() => form.textRef.current?.focus({ preventScroll: true })); }} />
            </div>
            {!preview && form.images.length > 0 && <p className="mb-1 text-xs text-slate-400">[🖼 Фото] — місце зображення</p>}
            {preview ? (
              <div className="markdown-card prose prose-invert prose-sm min-h-44 max-w-none rounded-xl border border-[#39545a] bg-[#1b2b33] p-3 text-slate-200">
                <MarkdownContent text={form.rawMarkdown} images={form.images} />
              </div>
            ) : <textarea
              id="new-card-content"
              aria-label="Текст"
              ref={form.textRef}
              value={form.markdown}
              onChange={(event) => form.updateMarkdown(event.target.value)}
              onPaste={form.handlePaste}
              rows={7}
              placeholder="Напиши нотатки або встав текст із буфера..."
              className="block min-h-44 w-full resize-y rounded-xl border border-[#39545a] bg-[#1b2b33] p-3 text-base text-slate-100 outline-none focus:border-indigo-500"
            />}
          </div>
        </fieldset>
        {form.error && (
          <p role="alert" className="mt-2 text-sm text-rose-400">
            {form.error}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-sm text-slate-300"
          >
            Скасувати
          </button>
          <button
            type="submit"
            disabled={form.saving || readingClipboard}
            className="whitespace-nowrap rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {form.saving ? 'Збереження…' : 'Зберегти нотатку'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
