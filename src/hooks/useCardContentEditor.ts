import { useEffect, useRef, useState } from 'react';
import { compressImageToDataUrl } from '../lib/clipboard';
import { insertImageReference, imageReference, rawImageOffset, updateVisibleImageText, visibleImageText } from '../lib/inlineImages';
import { createId } from '../lib/tree';
import type { CardImage } from '../types/card';

interface EditorOptions {
  contentMarkdown: string;
  images: CardImage[];
  onSaveMarkdown: (markdown: string) => void;
  onSaveImages: (markdown: string, images: CardImage[]) => void;
}

export function useCardContentEditor({ contentMarkdown, images, onSaveMarkdown, onSaveImages }: EditorOptions) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(contentMarkdown);
  const [imageError, setImageError] = useState('');
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const latest = useRef(contentMarkdown);
  const lastSaved = useRef(contentMarkdown);
  const imageList = useRef(images);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const editing = useRef(false);
  editing.current = isEditing;

  useEffect(() => {
    if (!editing.current) {
      latest.current = contentMarkdown;
      lastSaved.current = contentMarkdown;
      setDraft(contentMarkdown);
    }
  }, [contentMarkdown]);

  useEffect(() => { imageList.current = images; }, [images]);

  function changeDraft(next: string) {
    latest.current = next;
    setDraft(next);
  }

  function save() {
    if (latest.current === lastSaved.current) return;
    lastSaved.current = latest.current;
    onSaveMarkdown(latest.current);
  }

  function toggleEditing() {
    if (isEditing) save();
    setIsEditing(!isEditing);
  }

  function restoreCursor(position: number) {
    const input = contentRef.current;
    if (!input) return;
    requestAnimationFrame(() => {
      input.focus();
      const visiblePosition = visibleImageText(latest.current.slice(0, position)).length;
      input.setSelectionRange(visiblePosition, visiblePosition);
    });
  }

  function selection() {
    const input = contentRef.current;
    const raw = latest.current;
    return {
      start: input ? rawImageOffset(raw, input.selectionStart) : raw.length,
      end: input ? rawImageOffset(raw, input.selectionEnd) : raw.length,
    };
  }

  function insertText(text: string) {
    if (!editing.current) {
      changeDraft(latest.current ? latest.current + '\n\n' + text : text);
      save();
      return;
    }
    const { start, end } = selection();
    changeDraft(latest.current.slice(0, start) + text + latest.current.slice(end));
    restoreCursor(start + text.length);
  }

  function insertImage(image: CardImage, range = selection(), isNew = false) {
    // Read the latest draft after compression, keeping edits made while it ran.
    const start = Math.min(range.start, latest.current.length);
    const end = Math.min(range.end, latest.current.length);
    const next = insertImageReference(latest.current, image, start, end);
    changeDraft(next);
    lastSaved.current = next;
    if (isNew) {
      const nextImages = [...imageList.current, image];
      imageList.current = nextImages;
      onSaveImages(next, nextImages);
    } else onSaveMarkdown(next);
    restoreCursor(start + imageReference(image).length);
  }

  async function insertFile(file: File) {
    const range = selection();
    try {
      const image = { id: createId(), dataUrl: await compressImageToDataUrl(file), name: file.name };
      if (!mounted.current) return;
      insertImage(image, range, true);
      setImageError('');
    } catch { if (mounted.current) setImageError('Не вдалося прочитати зображення.'); }
  }

  return {
    isEditing, setIsEditing, draft, changeDraft, contentRef, imageError,
    save, toggleEditing, insertText, insertImage, insertFile,
    visibleDraft: visibleImageText(draft),
    changeVisibleDraft: (next: string) => {
      const raw = updateVisibleImageText(latest.current, next);
      changeDraft(raw);
      return raw;
    },
    focusEditor: () => {
      setIsEditing(true);
      requestAnimationFrame(() => contentRef.current?.focus());
    },
  };
}
