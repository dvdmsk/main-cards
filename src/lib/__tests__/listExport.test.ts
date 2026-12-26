import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { tableText, tableWorkbook, tasksExport } from '../listExport';

describe('list export', () => {
  it('exports only supplied tasks and preserves text in a valid workbook', async () => {
    const table = tasksExport([{ text: '=1+1 <тест> & текст', isCompleted: false, linkedNoteId: null }], [], []);
    expect(tableText(table)).toContain('=1+1 <тест> & текст');
    const files = unzipSync(await tableWorkbook(table));
    const sheet = strFromU8(files['xl/worksheets/sheet1.xml']);
    expect(sheet).toContain('=1+1 &lt;тест&gt; &amp; текст');
    expect(sheet).toContain('t="inlineStr"');
    expect(sheet).not.toContain('<f>');
    const doc = new DOMParser().parseFromString(sheet, 'application/xml');
    expect(doc.querySelector('parsererror')).toBeNull();
    expect(doc.querySelectorAll('row')).toHaveLength(2);
  });
});
