import { isHtmlDocument } from './htmlPreview';
import { parseTaskList, plainTaskText } from './parseTaskList';

export type DayFilter = 'today' | 'tomorrow' | 'scheduled' | 'undated';

export function localDateKey(date = new Date()): string {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

export function relativeDateKey(offset: number, now = new Date()): string {
  const date = new Date(now);
  date.setDate(date.getDate() + offset);
  return localDateKey(date);
}

export function matchesDay(plannedDate: string | null | undefined, filter: DayFilter, now = new Date()): boolean {
  const valid = Boolean(plannedDate && /^\d{4}-\d{2}-\d{2}$/.test(plannedDate));
  if (filter === 'undated') return !valid;
  if (!valid) return false;
  if (filter === 'today') return plannedDate === relativeDateKey(0, now);
  if (filter === 'tomorrow') return plannedDate === relativeDateKey(1, now);
  return plannedDate! > relativeDateKey(1, now) || plannedDate! < relativeDateKey(0, now);
}

export function taskImportItems(text: string, html = ''): string[] {
  if (isHtmlDocument(text)) return [text.trim()];
  const items = parseTaskList(text, html);
  if (items.length) return items;
  return text.split(/[\r\n\u2028\u2029]+/).map(line => plainTaskText(line.trim())).filter(Boolean);
}

export function taskClipboardText(text: string, html = ''): string {
  if (isHtmlDocument(text)) return text;
  const items = parseTaskList(text, html);
  if (items.length > 1) return items.map(item => '- ' + item).join('\n');
  return text || items[0] || '';
}

/** Read the original clipboard markup so list boundaries survive rich-text copies. */
export async function readTaskClipboard(): Promise<string> {
  if (!navigator.clipboard) throw new Error('Clipboard unavailable');
  if (navigator.clipboard.read) {
    try {
      for (const item of await navigator.clipboard.read()) {
        const html = item.types.includes('text/html') ? await (await item.getType('text/html')).text() : '';
        const text = item.types.includes('text/plain') ? await (await item.getType('text/plain')).text() : '';
        const content = taskClipboardText(text, html);
        if (content.trim()) return content;
      }
      return '';
    } catch {
      // Some browsers only permit readText().
    }
  }
  return navigator.clipboard.readText();
}
