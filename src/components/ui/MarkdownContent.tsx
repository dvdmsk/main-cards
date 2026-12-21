import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { IMAGE_REF_PREFIX } from '../../lib/inlineImages';
import type { CardImage } from '../../types/card';

export function MarkdownContent({ text, images = [] }: { text: string; images?: CardImage[] }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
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
  );
}
