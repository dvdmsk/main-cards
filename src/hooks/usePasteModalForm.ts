import { useEffect, useRef, useState } from 'react';
import {
  compressImageToDataUrl,
  parsePastedPayload,
  type ParsedClipboard,
} from '../lib/clipboard';
import { createId } from '../lib/tree';
import { imageReference, insertImageReference, rawImageOffset, updateVisibleImageText, visibleImageText } from '../lib/inlineImages';
import type { CardImage } from '../types/card';

interface UsePasteModalFormOptions {
  open: boolean;
  defaultParentId: string | null;
  defaultWorkspaceId: string;
  clipboardMode: boolean;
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

export function usePasteModalForm({
  open,
  defaultParentId,
  defaultWorkspaceId,
  clipboardMode,
  clipboardPayload,
  onClose,
  onSave,
}: UsePasteModalFormOptions) {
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
    const initialImages = clipboardPayload?.images ?? [];
    const initialText = clipboardPayload?.contentMarkdown ?? '';
    setMarkdown(initialText + initialImages.map(imageReference).join(''));
    setHtml(clipboardPayload?.contentHtml ?? '');
    setImages(clipboardPayload?.images ?? []);
    setError('');
  }, [open, defaultParentId, defaultWorkspaceId, clipboardPayload]);

  const insertText = (text: string) => {
    const input = textRef.current;
    const visible = visibleImageText(markdown);
    const start = input?.selectionStart ?? visible.length;
    const end = input?.selectionEnd ?? start;
    setMarkdown(previous => {
      const from = rawImageOffset(previous, start);
      const to = rawImageOffset(previous, end);
      return previous.slice(0, from) + text + previous.slice(to);
    });
    setHtml('');
    if (!title.trim()) setTitle(parsePastedPayload('', text).title);
    input?.focus({ preventScroll: true });
    requestAnimationFrame(() => input?.setSelectionRange(start + text.length, start + text.length));
  };

  const addImage = async (file: File) => {
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const image = { id: createId(), dataUrl, name: file.name };
      const input = textRef.current;
      const start = input?.selectionStart ?? visibleImageText(markdown).length;
      const end = input?.selectionEnd ?? start;
      setImages(previous => [...previous, image]);
      setMarkdown(previous => insertImageReference(previous, image, rawImageOffset(previous, start), rawImageOffset(previous, end)));
      setHtml('');
      if (!title.trim()) setTitle('Зображення');
      requestAnimationFrame(() => {
        input?.focus({ preventScroll: true });
        input?.setSelectionRange(start + 1, start + 1);
      });
    } catch { setError('Не вдалося прочитати зображення.'); }
  };

  const handlePaste = async (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const image = Array.from(event.clipboardData.files).find((file) => file.type.startsWith('image/'));
    if (image) {
      event.preventDefault();
      await addImage(image);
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
        title: title.trim() || parsePastedPayload('', markdown).title || 'Нова нотатка',
        contentMarkdown: markdown,
        contentHtml: html,
        images,
      });
      onClose();
    } catch {
      setError('Не вдалося зберегти нотатку. Спробуй ще раз.');
    } finally {
      setSaving(false);
    }
  };

  const removeImage = (id: string) => {
    setImages((previous) => previous.filter((item) => item.id !== id));
    setMarkdown(previous => previous.replaceAll(imageReference(images.find(image => image.id === id) ?? { id, dataUrl: '' }), ''));
  };

  const updateMarkdown = (next: string) => {
    setMarkdown(previous => updateVisibleImageText(previous, next));
    setHtml('');
  };

  return {
    workspaceId,
    setWorkspaceId,
    parentId,
    title,
    setTitle,
    markdown: visibleImageText(markdown),
    rawMarkdown: markdown,
    updateMarkdown,
    images,
    addImage,
    removeImage,
    saving,
    error,
    textRef,
    insertText,
    handlePaste,
    handleSubmit,
  };
}
