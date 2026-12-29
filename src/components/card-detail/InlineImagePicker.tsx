import { useState } from 'react';
import { Images, X } from 'lucide-react';
import type { CardImage } from '../../types/card';

export function InlineImagePicker({
  images,
  onSelect,
  onDelete,
}: {
  images: CardImage[];
  onSelect: (image: CardImage) => void;
  onDelete?: (imageId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  if (!images.length) return null;
  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}
        className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs text-slate-100 hover:bg-white/10 hover:text-white">
        <Images className="h-4 w-4" /> З наявних
      </button>
      {open && (
        <div className="animate-dropdown-in absolute right-0 top-full z-20 mt-1 flex max-w-xs flex-wrap gap-2 rounded-xl border border-[#4b636d] bg-[#263940] p-2 shadow-xl">
          {images.map(image => (
            <div key={image.id} className="relative">
              <button type="button" onClick={() => { onSelect(image); setOpen(false); }}
                aria-label={`Вставити: ${image.name || 'зображення'}`}
                className="rounded-lg border border-[#4b636d] p-1 hover:border-indigo-400">
                <img src={image.dataUrl} alt="" className="h-14 w-20 rounded object-cover" />
              </button>
              {onDelete && (
                <button
                  type="button"
                  aria-label={`Видалити: ${image.name || 'зображення'}`}
                  title="Видалити зображення"
                  onClick={() => onDelete(image.id)}
                  className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-white/20 bg-rose-600 text-white shadow hover:bg-rose-500"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
