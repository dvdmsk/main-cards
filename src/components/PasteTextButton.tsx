import { useState } from 'react';
import { ClipboardPaste } from 'lucide-react';

interface PasteTextButtonProps {
  onText: (text: string) => void;
  onFallback: () => void;
}

export function PasteTextButton({ onText, onFallback }: PasteTextButtonProps) {
  const [hint, setHint] = useState(false);

  const handlePaste = async () => {
    try {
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
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void handlePaste()}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-indigo-500/15 px-2.5 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/25"
      >
        <ClipboardPaste className="h-4 w-4" /> Вставити
      </button>
      {hint && (
        <span role="status" className="max-w-48 text-right text-[11px] text-slate-400">
          Утримуй поле й обери «Вставити» або натисни Ctrl+V / Cmd+V.
        </span>
      )}
    </span>
  );
}
