import type { CardImage } from '../types/card';

export const IMAGE_REF_PREFIX = '#card-image-';

export function imageReference(image: CardImage): string {
  const name = Array.from(image.name || 'Зображення')
    .map(char => ['[', ']', '\\', '\r', '\n'].includes(char) ? ' ' : char).join('');
  return `![${name}](${IMAGE_REF_PREFIX}${image.id})`;
}

export function insertImageReference(text: string, image: CardImage, start = text.length, end = start) {
  return text.slice(0, start) + imageReference(image) + text.slice(end);
}

export function removeImageReferences(text: string, id: string) {
  return text.replace(/!\[[^\]\n]*\]\(#card-image-([^\s)]+)\)/g, (match, imageId: string) =>
    imageId === id ? '' : match);
}

const internalImagePattern = /!\[[^\]\n]*\]\(#card-image-[^\s)]+\)/g;
export const IMAGE_EDITOR_MARKER = '[🖼 Фото]';

/** Show a single marker in the editor and keep the full reference in storage. */
export function visibleImageText(text: string) {
  return text.replace(internalImagePattern, IMAGE_EDITOR_MARKER);
}

export function rawImageOffset(text: string, visibleOffset: number) {
  let hidden = 0;
  for (const match of text.matchAll(internalImagePattern)) {
    const visibleStart = (match.index ?? 0) - hidden;
    if (visibleOffset <= visibleStart) break;
    hidden += match[0].length - IMAGE_EDITOR_MARKER.length;
  }
  return Math.min(text.length, Math.max(0, visibleOffset) + hidden);
}

export function updateVisibleImageText(raw: string, next: string) {
  const previous = visibleImageText(raw);
  if (previous === next) return raw;
  let start = 0;
  while (start < previous.length && start < next.length && previous[start] === next[start]) start++;
  let suffix = 0;
  while (suffix < previous.length - start && suffix < next.length - start &&
    previous[previous.length - 1 - suffix] === next[next.length - 1 - suffix]) suffix++;
  const from = rawImageOffset(raw, start);
  const to = rawImageOffset(raw, previous.length - suffix);
  return raw.slice(0, from) + next.slice(start, next.length - suffix) + raw.slice(to);
}
