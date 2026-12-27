import { useState } from 'react';
import { Eye, Loader2, Paperclip, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { googleDrivePreviewUrl } from '../../lib/googleDrivePicker';
import { IMAGE_REF_PREFIX } from '../../lib/inlineImages';
import { attachmentBlob, loadAttachmentContent, subscribeTaskAttachments } from '../../lib/taskAttachments';
import type { CardImage } from '../../types/card';
import { DrivePreviewModal } from '../modals/DrivePreviewModal';
import { Modal } from './Modal';

function loadAttachmentByRef(ref: string): Promise<{ name: string; url: string; kind: 'pdf' | 'image' | 'other'; isBlob: boolean }> {
  const [workspaceId, encodedKey, itemId] = ref.split('/');
  const taskKey = decodeURIComponent(encodedKey ?? '');
  return new Promise((resolve, reject) => {
    let done = false;
    const unsub = subscribeTaskAttachments(
      workspaceId,
      taskKey,
      (items) => {
        if (done) return;
        done = true;
        unsub();
        const found = items.find((i) => i.id === itemId);
        if (!found) { reject(new Error('Вкладення не знайдено')); return; }
        void loadAttachmentContent(workspaceId, found).then((content) => {
          const isPdf = /^application\/pdf$/i.test(found.mime ?? '') || /\.pdf$/i.test(found.name);
          const isImg = /^image\/(png|jpeg|webp|gif|avif)$/i.test(found.mime ?? '');
          if (isPdf) {
            resolve({ name: found.name, url: URL.createObjectURL(attachmentBlob(content)), kind: 'pdf', isBlob: true });
          } else if (isImg) {
            resolve({ name: found.name, url: content, kind: 'image', isBlob: false });
          } else {
            resolve({ name: found.name, url: URL.createObjectURL(attachmentBlob(content)), kind: 'other', isBlob: true });
          }
        }).catch(reject);
      },
      (err) => {
        if (done) return;
        done = true;
        unsub();
        reject(err instanceof Error ? err : new Error('Не вдалося завантажити вкладення'));
      },
    );
  });
}

export function MarkdownContent({ text, images = [] }: { text: string; images?: CardImage[] }) {
  const [drivePreview, setDrivePreview] = useState<{ title: string; originalUrl: string; previewUrl: string } | null>(null);
  const [filePreview, setFilePreview] = useState<{ name: string; url: string; kind: 'pdf' | 'image' | 'other'; isBlob: boolean } | null>(null);
  const [loadingRef, setLoadingRef] = useState<string | null>(null);

  const closeFilePreview = () => {
    if (filePreview?.isBlob) URL.revokeObjectURL(filePreview.url);
    setFilePreview(null);
  };

  return (
    <>
    <ReactMarkdown remarkPlugins={[remarkGfm]} urlTransform={(url) => url} components={{
      p({ children, ...props }) {
        return <p {...props} className={props.className ? `${props.className} whitespace-pre-line` : 'whitespace-pre-line'}>{children}</p>;
      },
      a({ href, children, ...props }) {
        const external = Boolean(href && /^(https?:)?\/\//i.test(href));
        if (href?.startsWith('attachment:')) {
          const ref = href.slice('attachment:'.length);
          const loading = loadingRef === ref;
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (loadingRef) return;
                setLoadingRef(ref);
                void loadAttachmentByRef(ref)
                  .then((data) => {
                    if (data.kind === 'other') {
                      const a = document.createElement('a');
                      a.href = data.url;
                      a.download = data.name;
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(data.url), 1000);
                    } else {
                      setFilePreview(data);
                    }
                  })
                  .catch(() => undefined)
                  .finally(() => setLoadingRef(null));
              }}
              className="my-0.5 inline-flex items-center gap-1.5 rounded-lg border border-teal-400/50 bg-teal-500/15 px-2.5 py-1.5 text-sm font-medium text-teal-100 shadow-sm transition-colors hover:border-teal-300/70 hover:bg-teal-500/25"
              title="Відкрити вкладення всередині"
            >
              <Paperclip className="h-3.5 w-3.5 shrink-0 text-teal-300" />
              <span>{children}</span>
              {loading ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" /> : <Eye className="h-3.5 w-3.5 shrink-0 text-teal-300" />}
            </button>
          );
        }
        const previewUrl = href ? googleDrivePreviewUrl(href) : null;
        if (previewUrl && href) {
          const title = typeof children === 'string' ? children : 'Файл Google Диска';
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDrivePreview({ title, originalUrl: href, previewUrl });
              }}
              className="my-0.5 inline-flex items-center gap-1.5 rounded-lg border border-teal-400/50 bg-teal-500/15 px-2.5 py-1.5 text-sm font-medium text-teal-100 shadow-sm transition-colors hover:border-teal-300/70 hover:bg-teal-500/25"
              title="Відкрити прев'ю всередині"
            >
              <span>{children}</span>
              <Eye className="inline h-3.5 w-3.5 shrink-0 text-teal-300" />
            </button>
          );
        }
        return <a href={href} {...props} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{children}</a>;
      },
      img({ src, alt, ...props }) {
        if (src?.startsWith(IMAGE_REF_PREFIX)) {
          const image = images.find(item => item.id === src.slice(IMAGE_REF_PREFIX.length));
          return image
            ? <img src={image.dataUrl} alt={alt || image.name || 'Зображення'} className="my-3 max-h-[65vh] max-w-full rounded-xl object-contain" />
            : <span className="text-xs text-slate-500">Зображення недоступне</span>;
        }
        return <img src={src} alt={alt || ''} {...props} />;
      },
    }}>{text}</ReactMarkdown>
    {drivePreview && (
      <DrivePreviewModal
        title={drivePreview.title}
        originalUrl={drivePreview.originalUrl}
        previewUrl={drivePreview.previewUrl}
        onClose={() => setDrivePreview(null)}
      />
    )}
    {filePreview && (
      <Modal
        onClose={closeFilePreview}
        ariaLabel={`Перегляд: ${filePreview.name}`}
        zIndexClass="z-[130]"
        panelClassName="flex h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#39545a] bg-[#1e2f35] shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#324a52] px-4 py-3">
          <h3 className="truncate text-sm font-semibold text-white">{filePreview.name}</h3>
          <button type="button" aria-label="Закрити" onClick={closeFilePreview}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center bg-[#0f1a20] p-2">
          {filePreview.kind === 'pdf' ? (
            <iframe src={filePreview.url} title={filePreview.name} className="h-full w-full rounded-lg border-0 bg-white" />
          ) : (
            <img src={filePreview.url} alt={filePreview.name} className="max-h-full max-w-full rounded-lg object-contain" />
          )}
        </div>
      </Modal>
    )}
    </>
  );
}
