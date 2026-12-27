import { useState } from 'react';
import { Code2, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { downloadTable, type ExportTable } from '../../lib/listExport';
import { ActionMenu } from './ActionMenu';

function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportMenu({
  getTable,
  getAiMarkdown,
  disabled = false,
}: {
  getTable: () => ExportTable;
  getAiMarkdown?: () => { filename: string; content: string };
  disabled?: boolean;
}) {
  const [error, setError] = useState('');
  const save = (format: 'txt' | 'xlsx') => {
    setError('');
    void downloadTable(getTable(), format).catch(() => setError('Не вдалося експортувати список.'));
  };
  const saveAi = () => {
    if (!getAiMarkdown) return;
    setError('');
    try {
      const { filename, content } = getAiMarkdown();
      downloadMarkdown(filename, content);
    } catch {
      setError('Не вдалося експортувати список для AI.');
    }
  };
  return <div className="relative">
    <ActionMenu label="Експорт" triggerIcon={<Download className="h-5 w-5" />}
      buttonClassName="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-[#39545a] disabled:opacity-40"
      actions={[
        { label: 'Текст (.txt)', icon: <FileText className="h-4 w-4" />, disabled, onSelect: () => save('txt') },
        { label: 'Excel (.xlsx)', icon: <FileSpreadsheet className="h-4 w-4" />, disabled, onSelect: () => save('xlsx') },
        ...(getAiMarkdown
          ? [{ label: 'Для AI (.md)', icon: <Code2 className="h-4 w-4 text-teal-300" />, disabled, onSelect: saveAi }]
          : []),
      ]}>{null}</ActionMenu>
    {error && <p role="alert" className="absolute right-0 z-10 w-48 rounded-lg bg-[#263940] p-2 text-xs text-rose-300">{error}</p>}
  </div>;
}
