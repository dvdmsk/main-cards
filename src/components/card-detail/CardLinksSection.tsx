import { useEffect, useState } from 'react';
import { ExternalLink, Eye, HardDrive, Link2, Plus, X } from 'lucide-react';
import {
  googleDrivePreviewUrl,
  googleDriveThumbnailUrl,
  isGoogleDrivePickerConfigured,
  pickGoogleDriveFile,
} from '../../lib/googleDrivePicker';
import { DrivePreviewModal } from '../modals/DrivePreviewModal';
import type { CardLink } from '../../types/card';

interface CardLinksSectionProps {
  links: CardLink[];
  onAddLink: (url: string, label?: string) => void;
  onDeleteLink: (linkId: string) => void;
}

export function CardLinksSection({
  links,
  onAddLink,
  onDeleteLink,
}: CardLinksSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [url, setUrl] = useState('');
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveError, setDriveError] = useState('');
  const [preview, setPreview] = useState<{ title: string; originalUrl: string; previewUrl: string } | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});
  const [draggingUrl, setDraggingUrl] = useState(false);
  const driveAvailable = isGoogleDrivePickerConfigured();

  useEffect(() => {
    if (!draggingUrl) return;
    const clear = () => setDraggingUrl(false);
    window.addEventListener('dragend', clear);
    window.addEventListener('drop', clear);
    return () => {
      window.removeEventListener('dragend', clear);
      window.removeEventListener('drop', clear);
    };
  }, [draggingUrl]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = url.trim();
    if (!rawUrl) return;
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    onAddLink(normalized);
    setUrl('');
    setShowForm(false);
  };

  const handlePickDrive = async () => {
    if (driveBusy) return;
    setDriveError('');
    setDriveBusy(true);
    try {
      const picked = await pickGoogleDriveFile();
      if (picked) onAddLink(picked.url, picked.name);
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : 'Не вдалося відкрити Google Диск.');
    } finally {
      setDriveBusy(false);
    }
  };

  return (
    <section
      onDragOver={(e) => {
        const types = Array.from(e.dataTransfer.types);
        if (types.includes('application/x-mindcards-link')) return;
        if (types.includes('text/uri-list') || types.includes('text/plain')) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'link';
          if (!draggingUrl) setDraggingUrl(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDraggingUrl(false);
      }}
      onDrop={(e) => {
        if (e.dataTransfer.types.includes('application/x-mindcards-link')) return;
        const raw = (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain') || '').trim();
        const firstUrl = raw.split(/\r?\n/).find((line) => line && !line.startsWith('#'))?.trim();
        if (!firstUrl || !/^https?:\/\//i.test(firstUrl)) return;
        e.preventDefault();
        e.stopPropagation();
        setDraggingUrl(false);
        onAddLink(firstUrl);
      }}
      className={`rounded-2xl border border-[#39545a] bg-[#23343d] p-4 transition-colors ${draggingUrl ? 'drop-zone-active' : ''}`}>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {draggingUrl ? 'Відпусти посилання…' : `Посилання (${links.length})`}
        </h4>
        <div className="flex items-center gap-1.5">
          {driveAvailable && (
            <button
              type="button"
              disabled={driveBusy}
              onClick={() => void handlePickDrive()}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-slate-100 hover:bg-teal-500/10 hover:text-white disabled:opacity-50"
            >
              <HardDrive className="h-3.5 w-3.5" />
              {driveBusy ? 'Відкриття…' : 'Google Диск'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-indigo-400 hover:bg-indigo-500/10"
          >
            <Plus className="h-3.5 w-3.5" />
            Додати
          </button>
        </div>
      </div>
      {driveError && (
        <p role="alert" className="mb-2 text-xs text-rose-300">
          {driveError}
        </p>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="animate-tab-in mb-2.5 space-y-1.5 rounded-lg border border-[#39545a] bg-[#263940] p-2.5"
        >
          <input
            type="text"
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="h-8 w-full rounded-md border border-[#39545a] bg-[#1b2b33] px-2.5 text-xs text-slate-100 outline-none focus:border-indigo-500/60"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-md px-2.5 py-1 text-[11px] text-slate-400 hover:text-slate-200"
            >
              Скасувати
            </button>
            <button
              type="submit"
              className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-500"
            >
              Зберегти
            </button>
          </div>
        </form>
      )}

      {links.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {links.map((link) => {
            const drivePreview = googleDrivePreviewUrl(link.url);
            const driveThumb = googleDriveThumbnailUrl(link.url);
            const title = link.label || link.url.replace(/^https?:\/\//, '');
            const showPopover = Boolean(drivePreview && hoveredId === link.id);
            return (
              <div
                key={link.id}
                draggable
                onDragStart={(e) => {
                  const md = `[${title}](${link.url})`;
                  e.dataTransfer.effectAllowed = 'copy';
                  e.dataTransfer.setData('application/x-mindcards-link', md);
                  e.dataTransfer.setData('text/plain', md);
                }}
                onMouseEnter={() => { if (drivePreview) setHoveredId(link.id); }}
                onMouseLeave={() => setHoveredId((prev) => (prev === link.id ? null : prev))}
                className="relative inline-flex max-w-full cursor-grab items-center gap-1.5 rounded-lg border border-[#39545a] bg-[#263940] px-2.5 py-1.5 text-xs text-slate-200 active:cursor-grabbing"
              >
                {drivePreview ? (
                  <HardDrive className="h-3.5 w-3.5 shrink-0 text-teal-300" />
                ) : (
                  <Link2 className="h-3 w-3 shrink-0 text-indigo-400" />
                )}

                {drivePreview ? (
                  <button
                    type="button"
                    onClick={() => setPreview({ title, originalUrl: link.url, previewUrl: drivePreview })}
                    className="inline-flex min-w-0 items-center gap-1 truncate text-left hover:text-teal-200"
                    title="Відкрити прев'ю прямо тут"
                  >
                    <span className="truncate">{title}</span>
                    <Eye className="h-3 w-3 shrink-0 text-teal-300/80" />
                  </button>
                ) : (
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="truncate hover:text-indigo-300"
                  >
                    {title}
                  </a>
                )}

                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Відкрити в новій вкладці"
                  title="Відкрити в новій вкладці"
                  className="shrink-0 text-slate-500 hover:text-white"
                >
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
                <button
                  type="button"
                  aria-label="Видалити посилання"
                  onClick={() => onDeleteLink(link.id)}
                  className="ml-0.5 text-slate-500 hover:text-rose-400"
                >
                  <X className="h-3 w-3" />
                </button>

                {showPopover && drivePreview && (
                  <div className="animate-dropdown-in pointer-events-none absolute bottom-full left-0 z-40 mb-2 w-60 overflow-hidden rounded-xl border border-[#4b636d] bg-[#162328] p-2 shadow-2xl">
                    {driveThumb && !failedThumbs[link.id] && (
                      <img
                        src={driveThumb}
                        alt={title}
                        onError={() => setFailedThumbs((prev) => ({ ...prev, [link.id]: true }))}
                        className="mb-1.5 h-28 w-full rounded-lg bg-black/20 object-cover"
                      />
                    )}
                    <p className="truncate text-[11px] font-semibold text-white">{title}</p>
                    <p className="text-[10px] text-teal-300">Клікни, щоб відкрити прев’ю всередині</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-slate-500">Немає прикріплених посилань.</p>
      )}

      {preview && (
        <DrivePreviewModal
          title={preview.title}
          originalUrl={preview.originalUrl}
          previewUrl={preview.previewUrl}
          onClose={() => setPreview(null)}
        />
      )}
    </section>
  );
}
