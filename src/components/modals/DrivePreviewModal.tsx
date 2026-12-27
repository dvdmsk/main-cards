import { ExternalLink, HardDrive, X } from 'lucide-react';
import { Modal } from '../ui/Modal';

interface DrivePreviewModalProps {
  title: string;
  originalUrl: string;
  previewUrl: string;
  onClose: () => void;
}

export function DrivePreviewModal({
  title,
  originalUrl,
  previewUrl,
  onClose,
}: DrivePreviewModalProps) {
  return (
    <Modal
      onClose={onClose}
      ariaLabel={`Перегляд: ${title}`}
      zIndexClass="z-[130]"
      panelClassName="flex h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#39545a] bg-[#1e2f35] shadow-2xl"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#324a52] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <HardDrive className="h-4 w-4 shrink-0 text-teal-300" />
          <h3 className="truncate text-sm font-semibold text-white">{title}</h3>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <a
            href={originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#4b636d] px-2.5 text-xs font-medium text-slate-200 hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Відкрити на Диску</span>
          </a>
          <button
            type="button"
            aria-label="Закрити"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 bg-[#0f1a20]">
        <iframe
          src={previewUrl}
          title={title}
          className="h-full w-full border-0"
          allow="autoplay"
        />
      </div>
    </Modal>
  );
}
