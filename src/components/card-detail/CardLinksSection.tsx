import { useState } from 'react';
import { ExternalLink, Link2, Plus, X } from 'lucide-react';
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
  const [label, setLabel] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = url.trim();
    if (!rawUrl) return;
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    onAddLink(normalized, label.trim() || undefined);
    setUrl('');
    setLabel('');
    setShowForm(false);
  };

  return (
    <section className="rounded-2xl border border-[#39545a] bg-[#23343d] p-4">
      <div className="mb-2.5 flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Посилання ({links.length})
        </h4>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-indigo-400 hover:bg-indigo-500/10"
        >
          <Plus className="h-3.5 w-3.5" />
          Додати
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="animate-tab-in mb-2.5 space-y-1.5 rounded-lg border border-[#39545a] bg-[#263940] p-2.5"
        >
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="h-8 w-full rounded-md border border-[#39545a] bg-[#1b2b33] px-2.5 text-xs text-slate-100 outline-none focus:border-indigo-500/60"
          />
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Назва (необов'язково)"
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
          {links.map((link) => (
            <div
              key={link.id}
              className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#39545a] bg-[#263940] px-2.5 py-1.5 text-xs text-slate-200"
            >
              <Link2 className="h-3 w-3 shrink-0 text-indigo-400" />
              <a
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="truncate hover:text-indigo-300"
              >
                {link.label || link.url.replace(/^https?:\/\//, '')}
              </a>
              <ExternalLink className="h-2.5 w-2.5 shrink-0 text-slate-500" />
              <button
                type="button"
                onClick={() => onDeleteLink(link.id)}
                className="ml-0.5 text-slate-500 hover:text-rose-400"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-slate-500">Немає прикріплених посилань.</p>
      )}
    </section>
  );
}
