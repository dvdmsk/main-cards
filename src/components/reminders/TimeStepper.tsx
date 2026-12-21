import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface TimeStepperProps {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}

export function TimeStepper({ label, value, max, onChange }: TimeStepperProps) {
  const ref = useRef<HTMLDivElement>(null);
  const changeRef = useRef(onChange);
  const valueRef = useRef(value);
  const [draft, setDraft] = useState(String(value).padStart(2, '0'));

  useEffect(() => {
    changeRef.current = onChange;
    valueRef.current = value;
  }, [onChange, value]);

  useEffect(() => {
    setDraft(String(value).padStart(2, '0'));
  }, [value]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      if (event.deltaY) {
        changeRef.current((valueRef.current + (event.deltaY > 0 ? 1 : max) + max + 1) % (max + 1));
      }
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  }, [max]);

  const step = (delta: number) => onChange((value + delta + max + 1) % (max + 1));

  const commit = () => {
    const parsed = Number(draft);
    const next =
      draft.trim() && Number.isInteger(parsed) ? Math.max(0, Math.min(max, parsed)) : value;
    onChange(Number(next));
    setDraft(String(next).padStart(2, '0'));
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-xs text-slate-400">{label}</span>
      <div
        ref={ref}
        className="flex w-16 flex-col items-center rounded-xl border border-[#343d50] bg-[#0f131b]"
      >
        <button
          type="button"
          aria-label={label + ' вгору'}
          onClick={() => step(1)}
          className="flex w-full justify-center p-1 text-indigo-300"
        >
          <ChevronUp className="h-4 w-4" />
        </button>
        <input
          aria-label={label}
          inputMode="numeric"
          value={draft}
          maxLength={2}
          onChange={(event) => setDraft(event.target.value.replace(/\D/g, ''))}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
              event.preventDefault();
              step(event.key === 'ArrowUp' ? 1 : -1);
            }
            if (event.key === 'Enter') {
              event.preventDefault();
              commit();
              event.currentTarget.blur();
            }
          }}
          className="w-full bg-transparent text-center text-xl font-semibold tabular-nums text-white outline-none"
        />
        <button
          type="button"
          aria-label={label + ' вниз'}
          onClick={() => step(-1)}
          className="flex w-full justify-center p-1 text-indigo-300"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
