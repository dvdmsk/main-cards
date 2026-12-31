import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ClipboardPaste } from 'lucide-react';

interface PasteTextButtonProps {
  onText: (text: string) => void;
  onFallback: () => void;
  fullWidth?: boolean;
  onImage?: (file: File) => void;
}

export function PasteTextButton({ onText, onFallback, onImage, fullWidth = false }: PasteTextButtonProps) {
  const [hint, setHint] = useState<'touch' | 'desktop' | null>(null);

  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(null), 6000);
    return () => window.clearTimeout(timer);
  }, [hint]);

  const handlePaste = async () => {
    const isTouch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    try {
      if (navigator.clipboard?.read) {
        try {
          const items = await navigator.clipboard.read();
          if (onImage) {
            for (const item of items) {
              const type = item.types.find(value => value.startsWith('image/'));
              if (type) {
                const blob = await item.getType(type);
                const ext = (type.split('/')[1]?.split(';')[0] || 'png').replace('jpeg', 'jpg');
                setHint(null);
                onImage(new File([blob], `Зображення.${ext}`, { type }));
                return;
              }
            }
          }
          for (const item of items) {
            const textType = item.types.find(value => value === 'text/plain' || value === 'text/uri-list');
            if (textType) {
              const text = (await (await item.getType(textType)).text()).trim();
              if (text) {
                setHint(null);
                onText(text);
                return;
              }
            }
          }
        } catch { /* Fall back to readText() when clipboard.read() is blocked or empty. */ }
      }
      const text = await navigator.clipboard.readText();
      if (!text) throw new Error('Empty clipboard');
      setHint(null);
      onText(text);
    } catch {
      setHint(isTouch ? 'touch' : 'desktop');
      onFallback();
    }
  };

  return (
    <span className={fullWidth ? "flex min-w-0" : "inline-flex"}>
      <button
        type="button"
        onClick={() => void handlePaste()}
        className={`btn-paste-glow inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-teal-400/45 bg-teal-500/15 px-2.5 py-1.5 text-xs font-medium text-teal-100 transition-colors hover:bg-teal-500/25 hover:text-white ${fullWidth ? "w-full" : ""}`}
      >
        <ClipboardPaste className="h-4 w-4" /> Вставити
      </button>
      {hint && createPortal(
        <span role="status" className="pointer-events-none fixed bottom-4 left-1/2 z-[200] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border border-[#4b636d] bg-[#254047] px-4 py-2 text-center text-xs text-slate-200 shadow-xl">
          {hint === 'touch'
            ? 'Фото з буфера Chrome на телефоні не вставляється — використай «Поділитися → MindCards» або «Файл або фото».'
            : 'Утримуй поле й обери «Вставити» або натисни Ctrl+V / Cmd+V.'}
        </span>, document.body
      )}
    </span>
  );
}
