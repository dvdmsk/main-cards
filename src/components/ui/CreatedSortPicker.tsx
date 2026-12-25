import { ArrowDownUp, ChevronDown } from 'lucide-react';
import { OptionPicker } from './OptionPicker';
import type { CreatedSort } from '../../lib/createdDates';

export function CreatedSortPicker({ value, onChange }: { value: CreatedSort; onChange: (value: CreatedSort) => void }) {
  return <OptionPicker label="Сортування" className="shrink-0" triggerContent={<>
    <ArrowDownUp className="h-4 w-4 text-teal-300" /><ChevronDown className="h-3 w-3 text-slate-400" />
  </>} value={value} onChange={next => onChange(next as CreatedSort)}
    options={[{ value: 'list', label: 'Порядок у списку' }, { value: 'newest', label: 'Спочатку нові' },
      { value: 'oldest', label: 'Спочатку старі' }]} />;
}
