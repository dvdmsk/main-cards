import { useState } from 'react';
import { Eye } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { googleDrivePreviewUrl } from '../../lib/googleDrivePicker';
import { IMAGE_REF_PREFIX } from '../../lib/inlineImages';
import type { CardImage } from '../../types/card';
import { DrivePreviewModal } from '../modals/DrivePreviewModal';

export function MarkdownContent({ text, images = [] }: { text: string; images?: CardImage[] }) {
  const [drivePreview, setDrivePreview] = useState<{ title: string; originalUrl: string; previewUrl: string } | null>(null);
  return (
    <>
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
      p({ children, ...props }) {
        return <p {...props} className={props.className ? `${props.className} whitespace-pre-line` : 'whitespace-pre-line'}>{children}</p>;
      },
      a({ href, children, ...props }) {
        const external = Boolean(href && /^(https?:)?\/\//i.test(href));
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
              className="inline-flex items-center gap-1 rounded-md border border-teal-400/30 bg-teal-500/10 px-1.5 py-0.5 text-teal-200 underline-offset-2 hover:bg-teal-500/20"
              title="Відкрити прев'ю всередині"
            >
              <span>{children}</span>
              <Eye className="inline h-3.5 w-3.5 shrink-0" />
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
    </>
  );
}
