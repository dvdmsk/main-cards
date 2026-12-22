import { useRef } from 'react';
import { ImagePlus } from 'lucide-react';

export function ImageInsertButton({ onFile, fullWidth = false }: { onFile: (file: File) => void; fullWidth?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" onClick={() => ref.current?.click()}
        className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium text-indigo-300 hover:bg-indigo-500/15 ${fullWidth ? "w-full border border-[#4b636d]" : ""}`}>
        <ImagePlus className="h-4 w-4" /> Зображення
      </button>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={event => {
        const file = event.target.files?.[0];
        if (file) onFile(file);
        event.target.value = '';
      }} />
    </>
  );
}
