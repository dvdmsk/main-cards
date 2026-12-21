import { X } from 'lucide-react';
import type { CardImage } from '../../types/card';

interface PasteImageStripProps {
  images: CardImage[];
  onRemove: (id: string) => void;
}

export function PasteImageStrip({ images, onRemove }: PasteImageStripProps) {
  if (images.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {images.map((image) => (
        <div key={image.id} className="relative">
          <img
            src={image.dataUrl}
            alt={image.name ?? 'Зображення'}
            className="h-20 w-24 rounded-lg object-cover"
          />
          <button
            type="button"
            aria-label="Прибрати зображення"
            onClick={() => onRemove(image.id)}
            className="absolute right-1 top-1 rounded bg-black/70 p-1 text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
    </div>
  );
}
