import { OptionPicker } from './OptionPicker';
import type { CreatedSort } from '../../lib/createdDates';

export function CreatedSortPicker({ value, onChange }: { value: CreatedSort; onChange: (value: CreatedSort) => void }) {
  return <OptionPicker label="Сортування" value={value} onChange={next => onChange(next as CreatedSort)}
    options={[{ value: 'list', label: 'Порядок у списку' }, { value: 'newest', label: 'Спочатку нові' },
      { value: 'oldest', label: 'Спочатку старі' }]} />;
}
