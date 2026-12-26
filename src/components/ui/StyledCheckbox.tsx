import { Check } from 'lucide-react';

export function StyledCheckbox({ checked, onChange, children }: {
  checked: boolean; onChange: (checked: boolean) => void; children: React.ReactNode;
}) {
  return <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-slate-200">
    <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} className="peer sr-only" />
    <span aria-hidden="true" className={'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-teal-300 ' +
      (checked ? 'border-teal-400 bg-teal-600 text-white' : 'border-[#66808a] bg-[#1b2b33] text-transparent')}>
      <Check className="h-3.5 w-3.5" strokeWidth={3} />
    </span>
    {children}
  </label>;
}
