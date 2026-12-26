import { useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { downloadTable, type ExportTable } from '../../lib/listExport';
import { ActionMenu } from './ActionMenu';

export function ExportMenu({ getTable, disabled = false }: { getTable: () => ExportTable; disabled?: boolean }) {
  const [error, setError] = useState('');
  const save = (format: 'txt' | 'xlsx') => {
    setError('');
    void downloadTable(getTable(), format).catch(() => setError('Не вдалося експортувати список.'));
  };
  return <div className="relative">
    <ActionMenu label="Експорт" triggerIcon={<Download className="h-5 w-5" />}
      buttonClassName="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-[#39545a] disabled:opacity-40"
      actions={[
        { label: 'Текст (.txt)', icon: <FileText className="h-4 w-4" />, disabled, onSelect: () => save('txt') },
        { label: 'Excel (.xlsx)', icon: <FileSpreadsheet className="h-4 w-4" />, disabled, onSelect: () => save('xlsx') },
      ]}>{null}</ActionMenu>
    {error && <p role="alert" className="absolute right-0 z-10 w-48 rounded-lg bg-[#263940] p-2 text-xs text-rose-300">{error}</p>}
  </div>;
}
