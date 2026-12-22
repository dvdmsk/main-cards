import { parsePastedPayload } from './clipboard';

export function noteMarkdown(title: string, markdown: string, html = ''): string {
  const body = markdown || (html ? parsePastedPayload(html, '').contentMarkdown : '');
  const heading = title.trim();
  if (!heading) return body;
  const firstHeading = body.match(/^\s*#{1,6}\s+(.+?)(?:\s+#+)?\s*(?:\n|$)/)?.[1]?.trim();
  if (firstHeading === heading) return body;
  return body ? '# ' + heading + '\n\n' + body : '# ' + heading;
}

export async function copyNoteText(text: string): Promise<void> {
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // Older browsers and embedded views may only support the selection-based API.
  }
  const previous = document.activeElement as HTMLElement | null;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();
  let copied = false;
  try { copied = document.execCommand('copy'); }
  finally { field.remove(); previous?.focus(); }
  if (!copied) throw new Error('Не вдалося скопіювати нотатку. Перевір дозвіл на буфер обміну.');
}
