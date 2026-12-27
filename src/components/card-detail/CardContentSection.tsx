import { useRef, useState } from 'react';
import { ClearConfirmModal } from './ClearConfirmModal';
import { Check, Code2, Copy, Edit3, Eye, HardDrive, Trash2, X } from 'lucide-react';
import { useCardContentEditor } from '../../hooks/useCardContentEditor';
import { isGoogleDrivePickerConfigured, pickGoogleDriveFile } from '../../lib/googleDrivePicker';
import { sanitizeHtmlForDisplay } from '../../lib/clipboard';
import { isHtmlDocument } from '../../lib/htmlPreview';
import { copyNoteText, noteMarkdown } from '../../lib/noteClipboard';
import { IMAGE_EDITOR_MARKER, IMAGE_REF_PREFIX, removeImageReferences } from '../../lib/inlineImages';
import type { CardImage } from '../../types/card';
import { MarkdownContent } from '../ui/MarkdownContent';
import { PasteTextButton } from '../ui/PasteTextButton';

interface CardContentSectionProps {
  title: string;
  label?: string;
  compact?: boolean;
  contentMarkdown: string;
  contentHtml: string;
  images: CardImage[];
  onSaveImages: (markdown: string, images: CardImage[]) => void;
  onSaveMarkdown: (markdown: string) => void;
}

export function CardContentSection(props: CardContentSectionProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [htmlMode, setHtmlMode] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  const editor = useCardContentEditor(props);
  const { isEditing, draft } = editor;
  const looksLikeHtml = isHtmlDocument(draft);
  const scrollToPasted = () => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const textarea = editor.contentRef.current;
        if (textarea) textarea.scrollTop = textarea.scrollHeight;
        bottomRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
      });
    });
  };

  const deleteImage = (imageId: string) => {
    const nextMarkdown = removeImageReferences(draft, imageId);
    const nextImages = props.images.filter(image => image.id !== imageId);
    editor.changeDraft(nextMarkdown);
    props.onSaveImages(nextMarkdown, nextImages);
  };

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
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{props.label ?? 'Вміст сторінки'}</h4>
        <div className="relative flex flex-wrap items-center gap-2">
          <button type="button" onClick={editor.toggleEditing}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#39545a] px-2.5 text-xs font-medium text-indigo-300 hover:text-white">
            {isEditing ? <Eye className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
            {isEditing ? 'Перегляд' : 'Редагувати'}
          </button>
          <PasteTextButton
            onImage={file => { void editor.insertFile(file).then(scrollToPasted); }}
            onText={text => { editor.insertText(text); scrollToPasted(); }}
            onFallback={editor.focusEditor}
          />
          {isGoogleDrivePickerConfigured() && (
            <button
              type="button"
              onClick={() => {
                void pickGoogleDriveFile()
                  .then((picked) => {
                    if (picked) {
                      editor.insertText(`[${picked.name}](${picked.url})`);
                      scrollToPasted();
                    }
                  })
                  .catch(() => undefined);
              }}
              title="Вставити посилання з Google Диска"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#39545a] px-2.5 text-xs text-teal-300 hover:text-white"
            >
              <HardDrive className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Диск</span>
            </button>
          )}
          <button type="button" onClick={() => {
            void copyNoteText(noteMarkdown(props.title, draft, props.contentHtml))
              .then(() => setCopyStatus('copied')).catch(() => setCopyStatus('error'));
          }} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#39545a] px-2.5 text-xs text-slate-200 hover:text-white">
            {copyStatus === 'copied' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copyStatus === 'copied' ? 'Скопійовано' : 'Копіювати'}
          </button>
          {!isEditing && looksLikeHtml && (
            <button type="button" onClick={() => setHtmlMode(value => !value)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#39545a] px-2.5 text-xs text-teal-300 hover:text-white">
              {htmlMode ? <Code2 className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {htmlMode ? 'Код' : 'HTML-прев’ю'}
            </button>
          )}
          <button type="button" disabled={!draft && !props.contentHtml} onClick={() => setConfirmClear(true)}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-40">
            <Trash2 className="h-3.5 w-3.5" /> Очистити
          </button>
        </div>
      </div>
      {copyStatus === 'error' && <p role="alert" className="mb-2 text-xs text-rose-300">Не вдалося скопіювати нотатку. Перевір дозвіл на буфер обміну.</p>}
      {editor.imageError && <p role="alert" className="text-xs text-rose-400">{editor.imageError}</p>}
      {isEditing ? (
        <>
          <textarea ref={editor.contentRef} value={editor.visibleDraft} autoFocus={!props.compact} rows={props.compact ? 6 : 12}
            onChange={event => {
              const raw = editor.changeVisibleDraft(event.target.value);
              props.onSaveMarkdown(raw);
            }}
            onBlur={editor.save}
            onPaste={event => {
              const file = Array.from(event.clipboardData.files).find(item => item.type.startsWith('image/'));
              if (file) { event.preventDefault(); void editor.insertFile(file); }
            }}
            placeholder="Встав або напиши текст у форматі Markdown (або HTML + CSS)..."
            className={`${props.compact ? 'min-h-[9rem]' : 'min-h-[22rem]'} w-full rounded-2xl border border-[#39545a] bg-[#263940] p-4 font-mono text-sm leading-relaxed text-slate-200 outline-none focus:border-indigo-500/60`}
          />
          {props.images.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-slate-400">{IMAGE_EDITOR_MARKER} у тексті:</span>
              {props.images.map(image => (
                <div key={image.id} className="inline-flex items-center gap-1.5 rounded-lg border border-[#39545a] bg-[#1b2b33] p-1 pr-1.5">
                  <button
                    type="button"
                    onClick={() => setLightboxImage(image.dataUrl)}
                    className="inline-flex items-center gap-1.5 text-left text-xs text-slate-200 hover:text-white"
                    title="Відкрити зображення"
                  >
                    <img src={image.dataUrl} alt="" className="h-6 w-6 rounded object-cover" />
                    <span className="max-w-[120px] truncate">{image.name || 'Фото'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Видалити зображення ${image.name || ''}`.trim()}
                    title="Видалити зображення"
                    onClick={() => deleteImage(image.id)}
                    className="flex h-5 w-5 items-center justify-center rounded-full text-slate-400 hover:bg-rose-600 hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      ) : looksLikeHtml && htmlMode ? (
        <div className="overflow-hidden rounded-2xl border border-[#39545a] bg-white">
          <iframe
            sandbox=""
            title={props.title || 'HTML-прев’ю'}
            srcDoc={draft}
            className={`${props.compact ? 'min-h-[12rem]' : 'min-h-[24rem]'} w-full border-0 bg-white`}
          />
        </div>
      ) : (
        <div tabIndex={0} aria-label="Редагувати вміст сторінки"
          onKeyDown={event => {
            if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault(); editor.setIsEditing(true);
            }
          }}
          onClick={event => { if (!(event.target as HTMLElement).closest('a')) editor.setIsEditing(true); }}
          className={`${props.compact ? 'min-h-[8rem] p-4' : 'min-h-[22rem] p-5 md:p-6'} markdown-card prose prose-invert prose-sm max-w-none cursor-text rounded-2xl border border-[#39545a] bg-[#263940]/70 text-slate-200 md:prose-base`}>
          {props.contentHtml && draft === props.contentMarkdown && !draft.includes(IMAGE_REF_PREFIX) ? (
            <div dangerouslySetInnerHTML={{ __html: sanitizeHtmlForDisplay(props.contentHtml) }} />
          ) : draft ? <MarkdownContent text={draft} images={props.images} /> : (
            <p className="text-sm italic text-slate-500">{props.compact ? 'Натисни тут, щоб додати опис.' : 'Натисни тут, щоб додати нотатки.'}</p>
          )}
        </div>
      )}
      <div ref={bottomRef} aria-hidden="true" className="h-px w-full" />
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="animate-backdrop-in fixed inset-0 z-[130] flex items-center justify-center bg-black/85 p-4"
        >
          <img
            src={lightboxImage}
            alt="Перегляд зображення"
            className="animate-modal-in max-h-[90vh] max-w-[90vw] rounded-xl border border-[#39545a] object-contain"
          />
        </div>
      )}
    </section>
  );
}
