import type { CardItem, WorkspaceMember } from '../types/card';
import { noteCreatedAt, formatCreatedAt } from './createdDates';

export interface ExportTable {
  title: string;
  columns: string[];
  rows: string[][];
}

export function notesExport(cards: CardItem[]): ExportTable {
  return {
    title: 'Нотатки',
    columns: ['Назва', 'Текст', 'Задачі', 'Посилання', 'Зображення', 'Створено'],
    rows: cards.map(card => [
      card.title, card.contentMarkdown,
      card.todos.map(todo => (todo.isCompleted ? '[x] ' : '[ ] ') + todo.text).join('\n'),
      card.links.map(link => link.label ? link.label + ' — ' + link.url : link.url).join('\n'),
      card.images.map(image => image.name || 'Зображення').join('\n'),
      formatCreatedAt(noteCreatedAt(card)),
    ]),
  };
}

export interface ExportTask {
  text: string;
  isCompleted: boolean;
  createdAt?: string;
  plannedDate?: string | null;
  assigneeId?: string | null;
  linkedNoteId: string | null;
}

export function tasksExport(tasks: ExportTask[], cards: CardItem[], members: WorkspaceMember[]): ExportTable {
  const titles = new Map(cards.map(card => [card.id, card.title]));
  const names = new Map(members.map(member => [member.uid, member.displayName]));
  return {
    title: 'Задачі',
    columns: ['Задача', 'Статус', 'Нотатка', 'Заплановано', 'Створено', 'Виконавець'],
    rows: tasks.map(task => [
      task.text, task.isCompleted ? 'Виконано' : 'Активна',
      task.linkedNoteId ? titles.get(task.linkedNoteId) ?? '' : '',
      task.plannedDate ?? '', formatCreatedAt(task.createdAt),
      task.assigneeId ? names.get(task.assigneeId) ?? '' : '',
    ]),
  };
}

export function tableText(table: ExportTable): string {
  return table.title + '\n\n' + table.rows.map(row =>
    table.columns.map((column, index) => column + ': ' + (row[index] ?? '')).join('\n')
  ).join('\n\n────────────────\n\n');
}

function xml(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

/** Generate a standard Office Open XML workbook with text cells. */
export async function tableWorkbook(table: ExportTable): Promise<Uint8Array> {
  const { zipSync, strToU8 } = await import('fflate');
  const sheetRows = [table.columns, ...table.rows].map((row, index) =>
    '<row r="' + (index + 1) + '">' + row.map(value =>
      '<c t="inlineStr"><is><t xml:space="preserve">' + xml(value ?? '') + '</t></is></c>'
    ).join('') + '</row>'
  ).join('');
  const files: Record<string, Uint8Array> = {};
  const add = (path: string, content: string) => { files[path] = strToU8(content); };
  add('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
  add('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  add('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xml(table.title.replace(/[\\/?*\[\]:]/g, ' ').slice(0, 31) || 'Export') + '" sheetId="1" r:id="rId1"/></sheets></workbook>');
  add('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>');
  add('xl/worksheets/sheet1.xml', '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + sheetRows + '</sheetData></worksheet>');
  return zipSync(files);
}

export async function downloadTable(table: ExportTable, format: 'txt' | 'xlsx') {
  const blob = format === 'txt'
    ? new Blob(['\uFEFF', tableText(table)], { type: 'text/plain;charset=utf-8' })
    : new Blob([new Uint8Array(await tableWorkbook(table)).buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = table.title + '.' + format;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
