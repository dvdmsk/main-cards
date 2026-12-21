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
