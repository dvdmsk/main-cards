import { useState } from 'react';
import { ClearConfirmModal } from './ClearConfirmModal';
import { Check, Copy, Edit3, Trash2 } from 'lucide-react';
import { useCardContentEditor } from '../../hooks/useCardContentEditor';
import { sanitizeHtmlForDisplay } from '../../lib/clipboard';
import { copyNoteText, noteMarkdown } from '../../lib/noteClipboard';
import { IMAGE_REF_PREFIX } from '../../lib/inlineImages';
import type { CardImage } from '../../types/card';
import { ImageInsertButton } from '../ui/ImageInsertButton';
import { MarkdownContent } from '../ui/MarkdownContent';
import { PasteTextButton } from '../ui/PasteTextButton';
import { InlineImagePicker } from './InlineImagePicker';

interface CardContentSectionProps {
  title: string;
  contentMarkdown: string;
  contentHtml: string;
  images: CardImage[];
  onSaveImages: (markdown: string, images: CardImage[]) => void;
  onSaveMarkdown: (markdown: string) => void;
}

export function CardContentSection(props: CardContentSectionProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const editor = useCardContentEditor(props);
  const { isEditing, draft } = editor;

  return (
    <section className="min-w-0 max-w-full">
      {confirmClear && <ClearConfirmModal title="Очистити вміст?"
        description="Текст буде очищено в чернетці. Зміна застосовується після збереження нотатки."
        onCancel={() => setConfirmClear(false)} onConfirm={() => {
          editor.changeDraft('');
          props.onSaveMarkdown('');
          setConfirmClear(false);
        }} />}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Вміст сторінки</h4>
        <div className="relative flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => {
            void copyNoteText(noteMarkdown(props.title, draft, props.contentHtml))
              .then(() => setCopyStatus('copied')).catch(() => setCopyStatus('error'));
          }} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#39545a] px-2 text-xs text-slate-200 hover:bg-[#39545a]">
            {copyStatus === 'copied' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copyStatus === 'copied' ? 'Скопійовано' : 'Копіювати Markdown'}
          </button>
          <button type="button" disabled={!draft && !props.contentHtml} onClick={() => setConfirmClear(true)} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-40">
            <Trash2 className="h-4 w-4" /> Очистити
          </button>
          <InlineImagePicker images={props.images} onSelect={image => editor.insertImage(image)} />
          <ImageInsertButton onFile={file => void editor.insertFile(file)} />
          <PasteTextButton onImage={file => void editor.insertFile(file)} onText={editor.insertText} onFallback={editor.focusEditor} />
          <button type="button" onClick={editor.toggleEditing}
            className="inline-flex min-h-9 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-indigo-400 hover:bg-indigo-500/10">
            <Edit3 className="h-3.5 w-3.5" /> {isEditing ? 'Перегляд' : 'Редагувати текст'}
          </button>
        </div>
      </div>
      {copyStatus === 'error' && <p role="alert" className="mb-2 text-xs text-rose-300">Не вдалося скопіювати нотатку. Перевір дозвіл на буфер обміну.</p>}
      {editor.imageError && <p role="alert" className="text-xs text-rose-400">{editor.imageError}</p>}
      {isEditing && props.images.length > 0 && <p className="mb-1 text-xs text-slate-400">▧ — місце зображення</p>}
      {isEditing ? (
        <textarea ref={editor.contentRef} value={editor.visibleDraft} autoFocus rows={12}
          onChange={event => {
            const raw = editor.changeVisibleDraft(event.target.value);
            props.onSaveMarkdown(raw);
          }}
          onBlur={editor.save}
          onPaste={event => {
            const file = Array.from(event.clipboardData.files).find(item => item.type.startsWith('image/'));
            if (file) { event.preventDefault(); void editor.insertFile(file); }
          }}
          placeholder="Встав або напиши текст у форматі Markdown..."
          className="min-h-[22rem] w-full rounded-2xl border border-[#39545a] bg-[#263940] p-4 font-mono text-base leading-relaxed text-slate-200 outline-none focus:border-indigo-500/60"
        />
      ) : (
        <div tabIndex={0} aria-label="Редагувати вміст сторінки"
          onKeyDown={event => {
            if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault(); editor.setIsEditing(true);
            }
          }}
          onClick={event => { if (!(event.target as HTMLElement).closest('a')) editor.setIsEditing(true); }}
          className="min-h-[22rem] markdown-card prose prose-invert prose-sm max-w-none cursor-text rounded-2xl border border-[#39545a] bg-[#263940]/70 p-5 text-slate-200 md:prose-base md:p-6">
          {props.contentHtml && draft === props.contentMarkdown && !draft.includes(IMAGE_REF_PREFIX) ? (
            <div dangerouslySetInnerHTML={{ __html: sanitizeHtmlForDisplay(props.contentHtml) }} />
          ) : draft ? <MarkdownContent text={draft} images={props.images} /> : (
            <p className="text-sm italic text-slate-500">Натисни тут, щоб додати нотатки.</p>
          )}
        </div>
      )}
    </section>
  );
}
