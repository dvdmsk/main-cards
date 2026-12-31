import DOMPurify from 'dompurify';
import TurndownService from 'turndown';
import type { CardImage } from '../types/card';
import { isHtmlDocument } from './htmlPreview';
import { createId } from './tree';

const turndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
});

// Keep code language classes if present
turndown.addRule('fencedCodeWithLang', {
  filter(node) {
    return (
      node.nodeName === 'PRE' &&
      node.firstChild !== null &&
      node.firstChild.nodeName === 'CODE'
    );
  },
  replacement(_content, node) {
    const codeNode = node.firstChild as HTMLElement;
    const className = codeNode.getAttribute('class') || '';
    const langMatch = className.match(/language-([a-zA-Z0-9_-]+)/);
    const lang = langMatch ? langMatch[1] : '';
    const text = codeNode.textContent || '';
    return `\n\n\`\`\`${lang}\n${text.replace(/\n$/, '')}\n\`\`\`\n\n`;
  },
});

export function sanitizeHtml(dirtyHtml: string): string {
  return DOMPurify.sanitize(dirtyHtml, {
    USE_PROFILES: { html: true },
    FORBID_ATTR: ['style', 'onclick', 'onerror', 'onload'],
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'style'],
  });
}

/** Open links from sanitized rich text outside the current app view. */
export function sanitizeHtmlForDisplay(dirtyHtml: string): string {
  const container = document.createElement('div');
  container.innerHTML = sanitizeHtml(dirtyHtml);
  container.querySelectorAll('a[href]').forEach(link => {
    if (/^(https?:)?\/\//i.test(link.getAttribute('href') ?? '')) {
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    }
  });
  return container.innerHTML;
}

export interface ParsedClipboard {
  title: string;
  contentMarkdown: string;
  contentHtml: string;
  images?: CardImage[];
}

export function extractTitle(markdown: string, fallback = 'Нова нотатка'): string {
  const lines = markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return fallback;

  const first = lines[0]
    .replace(/^#{1,6}\s+/, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/^\d+\.\s+/, '')
    .replace(/[*_`~>]/g, '')
    .trim();

  if (!first) return fallback;
  return first.length > 64 ? `${first.slice(0, 61)}...` : first;
}

export function parsePastedPayload(html: string, plainText: string): ParsedClipboard {
  const trimmedHtml = html.trim();
  const trimmedText = plainText.trim();

  if (trimmedHtml) {
    const cleanHtml = sanitizeHtml(trimmedHtml);
    const markdown = turndown.turndown(cleanHtml).trim() || trimmedText;
    return {
      title: extractTitle(markdown, 'Збережена відповідь'),
      contentMarkdown: markdown,
      contentHtml: cleanHtml,
    };
  }

  return {
    title: extractTitle(trimmedText, 'Збережена відповідь'),
    contentMarkdown: trimmedText,
    contentHtml: '',
  };
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} • ${hh}:${min}`;
}

export function formatShortTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}.${mm} • ${hh}:${min}`;
}

function extractHtmlPlainText(html: string): string {
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.body.querySelectorAll('script, style, svg, noscript, template').forEach((el) => el.remove());
    return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
  }
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(head|script|style|svg|noscript|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripMarkdownPreview(markdown: string, maxLen = 96): string {
  const plain = isHtmlDocument(markdown)
    ? extractHtmlPlainText(markdown)
    : markdown
        .replace(/```[\s\S]*?```/g, '[код]')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/[*_`~>]/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
  if (!plain) return 'Порожня нотатка';
  return plain.length > maxLen ? `${plain.slice(0, maxLen - 3)}...` : plain;
}

/**
 * Compresses an uploaded/pasted image to stay lightweight for Firestore Spark (1 MB doc limit).
 */
export function compressImageToDataUrl(file: File, maxWidth = 1024, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Не вдалося прочитати зображення'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Некоректний формат зображення'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export async function readClipboardPayload(): Promise<ParsedClipboard | null> {
  if (!navigator.clipboard) throw new Error('Clipboard unavailable');
  if (navigator.clipboard.read) {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const html = item.types.includes('text/html')
          ? await (await item.getType('text/html')).text()
          : '';
        const text = item.types.includes('text/plain')
          ? await (await item.getType('text/plain')).text()
          : '';
        if (html.trim() || text.trim()) return parsePastedPayload(html, text);
        const imageType = item.types.find((type) => type === 'image/png' || type === 'image/jpeg' || type === 'image/webp');
        if (imageType) {
          const blob = await item.getType(imageType);
          const file = new File([blob], 'Зображення', { type: imageType });
          const dataUrl = await compressImageToDataUrl(file);
          return {
            title: 'Зображення',
            contentMarkdown: '',
            contentHtml: '',
            images: [{ id: createId(), dataUrl, name: file.name }],
          };
        }
      }
      return null;
    } catch {
      // Some browsers expose read() but only permit readText().
    }
  }
  const text = await navigator.clipboard.readText();
  return text.trim() ? parsePastedPayload('', text) : null;
}
