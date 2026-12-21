import { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Edit3 } from 'lucide-react';
import { sanitizeHtml } from '../../lib/clipboard';
import { PasteTextButton } from '../ui/PasteTextButton';

interface CardContentSectionProps {
  contentMarkdown: string;
  contentHtml: string;
  onSaveMarkdown: (markdown: string) => void;
}

export function CardContentSection({
  contentMarkdown,
  contentHtml,
  onSaveMarkdown,
}: CardContentSectionProps) {
  const [isEditing, setIsEditing] = useState(true);
  const [draft, setDraft] = useState(contentMarkdown);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Вміст сторінки
        </h4>
        <div className="flex items-center gap-2">
          {isEditing && (
            <PasteTextButton
              onText={(text) => {
                const input = contentRef.current;
                if (!input) return;
                const start = input.selectionStart;
                const end = input.selectionEnd;
                setDraft((previous) => previous.slice(0, start) + text + previous.slice(end));
                input.focus();
                requestAnimationFrame(() =>
                  input.setSelectionRange(start + text.length, start + text.length),
                );
              }}
              onFallback={() => contentRef.current?.focus()}
            />
          )}
          <button
            type="button"
            onClick={() => setIsEditing((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-indigo-400 transition-colors hover:bg-indigo-500/10"
          >
            <Edit3 className="h-3.5 w-3.5" />
            {isEditing ? 'Перегляд' : 'Редагувати текст'}
          </button>
        </div>
      </div>

      {isEditing ? (
        <textarea
          ref={contentRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft !== contentMarkdown) {
              onSaveMarkdown(draft);
            }
          }}
          rows={12}
          placeholder="Встав або напиши текст у форматі Markdown..."
          className="w-full rounded-2xl border border-[#262d3d] bg-[#161b26] p-4 font-mono text-base leading-relaxed text-slate-200 outline-none focus:border-indigo-500/60"
        />
      ) : (
        <div
          onClick={(event) => {
            if (!(event.target as HTMLElement).closest('a')) setIsEditing(true);
          }}
          className="markdown-card prose prose-invert prose-sm max-w-none cursor-text rounded-2xl border border-[#262d3d] bg-[#161b26]/70 p-5 text-slate-200 md:prose-base md:p-6"
        >
          {contentHtml && draft === contentMarkdown ? (
            <div
              dangerouslySetInnerHTML={{
                __html: sanitizeHtml(contentHtml),
              }}
            />
          ) : draft ? (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{draft}</ReactMarkdown>
          ) : (
            <p className="text-sm italic text-slate-500">
              Натисни тут, щоб додати нотатки.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
