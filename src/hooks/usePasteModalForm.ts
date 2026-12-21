import { useEffect, useRef, useState } from 'react';
import {
  compressImageToDataUrl,
  parsePastedPayload,
  type ParsedClipboard,
} from '../lib/clipboard';
import { createId } from '../lib/tree';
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
    setMarkdown(clipboardPayload?.contentMarkdown ?? '');
    setHtml(clipboardPayload?.contentHtml ?? '');
    setImages(clipboardPayload?.images ?? []);
    setError('');
  }, [open, defaultParentId, defaultWorkspaceId, clipboardPayload]);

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
    const image = Array.from(event.clipboardData.files).find((file) =>
      file.type.startsWith('image/'),
    );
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

  const removeImage = (id: string) => {
    setImages((previous) => previous.filter((item) => item.id !== id));
  };

  const updateMarkdown = (next: string) => {
    setMarkdown(next);
    setHtml('');
  };

  return {
    workspaceId,
    setWorkspaceId,
    parentId,
    title,
    setTitle,
    markdown,
    updateMarkdown,
    images,
    removeImage,
    saving,
    error,
    textRef,
    insertText,
    handlePaste,
    handleSubmit,
  };
}
