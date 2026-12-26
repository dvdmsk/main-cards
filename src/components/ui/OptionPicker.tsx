import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, UserRound } from 'lucide-react';

export interface PickerOption {
  value: string;
  label: string;
  avatar?: string;
  person?: boolean;
}

function Avatar({ option }: { option: PickerOption }) {
  const [failed, setFailed] = useState(false);
  if (!option.person) return null;
  return option.avatar && !failed
    ? <img src={option.avatar} alt="" onError={() => setFailed(true)} className="h-6 w-6 shrink-0 rounded-full object-cover" />
    : <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300">
        {option.label ? <span className="text-[10px] font-semibold">{option.label.slice(0, 1).toUpperCase()}</span> : <UserRound className="h-4 w-4" />}
      </span>;
}

interface Props {
  label: string;
  value: string;
  options: PickerOption[];
  onChange: (value: string) => void;
  className?: string;
  triggerContent?: ReactNode;
}

export function OptionPicker({ label, value, options, onChange, className = '', triggerContent }: Props) {
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number; width: number; maxHeight: number; noteColor?: string } | null>(null);
  const selected = options.find(option => option.value === value);

  function open() {
    const el = trigger.current;
    const rect = el?.getBoundingClientRect();
    if (!rect || !el) return;
    const noteColor = getComputedStyle(el).getPropertyValue('--note-color').trim() || undefined;
    const width = Math.min(Math.max(rect.width, 200), window.innerWidth - 16);
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const height = Math.min(280, options.length * 40 + 12);
    const useAbove = below < height && above > below;
    const maxHeight = Math.min(280, Math.max(40, useAbove ? above : below));
    setPosition({
      width, maxHeight, noteColor,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
      top: useAbove ? Math.max(8, rect.top - Math.min(height, maxHeight) - 4) : rect.bottom + 4,
    });
  }

  useEffect(() => {
    if (!position) return;
    const close = () => setPosition(null);
    const pointer = (event: PointerEvent) => {
      if (!popup.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) close();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { close(); trigger.current?.focus(); }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const buttons = Array.from(popup.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
      }
      if (event.key === 'Tab') close();
    };
    popup.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
    document.addEventListener('pointerdown', pointer);
    document.addEventListener('keydown', key);
    window.addEventListener('resize', close);
    const scroll = (event: Event) => { if (!popup.current?.contains(event.target as Node)) close(); };
    window.addEventListener('scroll', scroll, true);
    return () => {
      document.removeEventListener('pointerdown', pointer);
      document.removeEventListener('keydown', key);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', scroll, true);
    };
  }, [position]);

  return (
    <span className={`inline-flex min-w-0 ${className}`}>
      <button ref={trigger} type="button" aria-label={label} title={label} aria-haspopup="listbox" aria-expanded={Boolean(position)}
        onClick={() => position ? setPosition(null) : open()}
        className="flex h-9 w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-[#4b636d] bg-[#1b2b33] px-2 text-xs text-slate-200 hover:border-indigo-500/60 focus-visible:outline-2 focus-visible:outline-indigo-400">
        {triggerContent ?? <>
          {selected && <Avatar key={selected.value} option={selected} />}
          <span className="min-w-0 flex-1 truncate text-left">{selected?.label ?? 'Обрати'}</span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-indigo-300 transition-transform duration-150 ${position ? 'rotate-180' : ''}`} />
        </>}
      </button>
      {position && createPortal(
        <div ref={popup} role="listbox" aria-label={label}
          style={{
            left: position.left,
            top: position.top,
            width: position.width,
            maxHeight: position.maxHeight,
            ...(position.noteColor ? { '--note-color': position.noteColor } : {}),
          } as React.CSSProperties}
          className={`animate-dropdown-in fixed z-[150] overflow-y-auto rounded-xl border border-[#4b636d] bg-[#293d48] p-1.5 shadow-2xl ${position.noteColor ? 'note-theme note-popup' : ''}`}>
          {options.map(option => (
            <button key={option.value} type="button" role="option" aria-selected={option.value === value}
              onClick={() => { onChange(option.value); setPosition(null); trigger.current?.focus(); }}
              className={`flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-sm outline-none hover:bg-[#303a50] focus:bg-[#303a50] ${option.value === value ? 'bg-indigo-500/15 text-indigo-200' : 'text-slate-200'}`}>
              <Avatar option={option} />
              <span className="min-w-0 flex-1 truncate">{option.label}</span>
              {option.value === value && <Check className="h-4 w-4 text-indigo-300" />}
            </button>
          ))}
        </div>, document.body)}
    </span>
  );
}
