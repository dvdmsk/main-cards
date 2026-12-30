import { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { compressImageToDataUrl } from '../../lib/clipboard';
import type { CardImage } from '../../types/card';

interface CardImagesSectionProps {
  images: CardImage[];
  onAddImage: (dataUrl: string, name: string) => void;
  onDeleteImage: (imgId: string) => void;
}

export function CardImagesSection({
  images,
  onAddImage,
  onDeleteImage,
}: CardImagesSectionProps) {
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFiles = async (files: File[]) => {
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const dataUrl = await compressImageToDataUrl(file);
        onAddImage(dataUrl, file.name);
      } catch {
        // ignore invalid file
      }
    }
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    await processFiles(files);
  };

  return (
    <>
      <section
        onDragOver={(e) => {
          if (Array.from(e.dataTransfer.types).includes('Files')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            if (!dragging) setDragging(true);
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
        }}
        onDrop={(e) => {
          const files = Array.from(e.dataTransfer.files ?? []);
          if (!files.length) return;
          e.preventDefault();
          e.stopPropagation();
          setDragging(false);
          void processFiles(files);
        }}
        className={`rounded-2xl border border-[#39545a] bg-[#23343d] p-4 transition-colors ${dragging ? 'drop-zone-active' : ''}`}>
        <div className="mb-2.5 flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {dragging ? 'Відпусти зображення…' : `Зображення (${images.length})`}
          </h4>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-indigo-400 hover:bg-indigo-500/10"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Завантажити
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void handleImageFile(e)}
          />
        </div>

        {images.length > 0 ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {images.map((img) => (
              <div
                key={img.id}
                className="group relative overflow-hidden rounded-lg border border-[#39545a] bg-[#263940]"
              >
                <img
                  src={img.dataUrl}
                  alt={img.name ?? 'Вкладення'}
                  onClick={() => setLightboxImage(img.dataUrl)}
                  className="h-24 w-full cursor-pointer object-cover"
                />
                <button
                  type="button"
                  aria-label={`Видалити зображення ${img.name ?? ''}`.trim()}
                  title="Видалити зображення"
                  onClick={() => onDeleteImage(img.id)}
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-black/75 text-slate-100 shadow transition-colors hover:bg-rose-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">Немає прикріплених зображень.</p>
        )}
      </section>

      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <img
            src={lightboxImage}
            alt="Перегляд зображення"
            className="animate-modal-in max-h-[90vh] max-w-[90vw] rounded-xl border border-[#39545a] object-contain"
          />
        </div>
      )}
    </>
  );
}
