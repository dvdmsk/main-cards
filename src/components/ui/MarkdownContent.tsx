import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { IMAGE_REF_PREFIX } from '../../lib/inlineImages';
import type { CardImage } from '../../types/card';

export function MarkdownContent({ text, images = [] }: { text: string; images?: CardImage[] }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
      p({ children, ...props }) {
        return <p {...props} className={props.className ? `${props.className} whitespace-pre-line` : 'whitespace-pre-line'}>{children}</p>;
      },
      a({ href, children, ...props }) {
        const external = Boolean(href && /^(https?:)?\/\//i.test(href));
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
  );
}
