import { useCallback, useEffect, useRef, useState } from 'react';
import {
  compressImageToDataUrl,
  parsePastedPayload,
  readClipboardPayload,
  type ParsedClipboard,
} from '../lib/clipboard';
import { createId } from '../lib/tree';

interface UseClipboardPasteOptions {
  disabled: boolean;
  onError: (message: string) => void;
}

/**
 * Manages clipboard reading, PasteModal state, and global window paste shortcuts.
 */
export function useClipboardPaste({ disabled, onError }: UseClipboardPasteOptions) {
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [clipboardMode, setClipboardMode] = useState(false);
  const [clipboardPayload, setClipboardPayload] = useState<ParsedClipboard | null>(null);
  const [readingClipboard, setReadingClipboard] = useState(false);
  const [pasteDefaultParentId, setPasteDefaultParentId] = useState<string | null>(null);
  const clipboardRequest = useRef(0);

  const handleCloseCreate = useCallback(() => {
    clipboardRequest.current += 1;
    setReadingClipboard(false);
    setPasteModalOpen(false);
  }, []);

  const handleOpenPaste = useCallback(async () => {
    const request = ++clipboardRequest.current;
    setClipboardPayload(null);
    setClipboardMode(true);
    setPasteDefaultParentId(null);
    setPasteModalOpen(true);
    setReadingClipboard(true);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const payload = await Promise.race([
        readClipboardPayload(),
        new Promise<null>((resolve) => {
          timeout = setTimeout(() => resolve(null), 30000);
        }),
      ]);
      if (request === clipboardRequest.current) setClipboardPayload(payload);
    } catch {
      if (request === clipboardRequest.current) {
        onError('Встав текст у поле вручну.');
      }
    } finally {
      clearTimeout(timeout);
      if (request === clipboardRequest.current) setReadingClipboard(false);
    }
  }, [onError]);

  const handleManualPaste = useCallback(() => {
    clipboardRequest.current += 1;
    setReadingClipboard(false);
  }, []);

  const handleCreateChild = useCallback((parentId: string | null) => {
    clipboardRequest.current += 1;
    setReadingClipboard(false);
    setClipboardMode(false);
    setClipboardPayload(null);
    setPasteDefaultParentId(parentId);
    setPasteModalOpen(true);
  }, []);

  useEffect(() => {
    const onWindowPaste = async (e: ClipboardEvent) => {
      if (e.defaultPrevented || pasteModalOpen || disabled) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const rawHtml = e.clipboardData?.getData('text/html') ?? '';
      const rawText = e.clipboardData?.getData('text/plain') ?? '';
      const image = Array.from(e.clipboardData?.files ?? []).find((file) =>
        file.type.startsWith('image/'),
      );
      if (!rawHtml.trim() && !rawText.trim() && image) {
        e.preventDefault();
        try {
          const dataUrl = await compressImageToDataUrl(image);
          setClipboardPayload({
            title: 'Зображення',
            contentMarkdown: '',
            contentHtml: '',
            images: [{ id: createId(), dataUrl, name: image.name }],
          });
          setClipboardMode(true);
          setPasteDefaultParentId(null);
          setPasteModalOpen(true);
        } catch {
          onError('Не вдалося прочитати зображення.');
        }
        return;
      }
      if (!rawHtml.trim() && !rawText.trim()) return;

      e.preventDefault();
      setClipboardPayload(parsePastedPayload(rawHtml, rawText));
      setClipboardMode(true);
      setPasteDefaultParentId(null);
      setPasteModalOpen(true);
    };

    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [disabled, onError, pasteModalOpen]);

  return {
    pasteModalOpen,
    clipboardMode,
    clipboardPayload,
    readingClipboard,
    pasteDefaultParentId,
    handleOpenPaste,
    handleManualPaste,
    handleCreateChild,
    handleCloseCreate,
  };
}
