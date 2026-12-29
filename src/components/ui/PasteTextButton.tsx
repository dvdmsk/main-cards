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
  const [hint, setHint] = useState(false);

  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(false), 5000);
    return () => window.clearTimeout(timer);
  }, [hint]);

  const handlePaste = async () => {
    try {
      if (onImage && navigator.clipboard?.read) {
        try {
          const items = await navigator.clipboard.read();
          for (const item of items) {
            const type = item.types.find(value => value.startsWith('image/'));
            if (type) {
              const blob = await item.getType(type);
              setHint(false);
              onImage(new File([blob], 'Зображення.' + (type.split('/')[1] || 'png'), { type }));
              return;
            }
          }
        } catch { /* Fall back to text when image access is unavailable. */ }
      }
      const text = await navigator.clipboard.readText();
      if (!text) throw new Error('Empty clipboard');
      setHint(false);
      onText(text);
    } catch {
      setHint(true);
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
          Утримуй поле й обери «Вставити» або натисни Ctrl+V / Cmd+V.
        </span>, document.body
      )}
    </span>
  );
}
