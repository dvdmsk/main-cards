import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';

const months = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat('uk-UA', { month: 'long' }).format(new Date(2024, index, 1)));
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

interface Props {
  value: Date;
  onChange: (value: Date) => void;
}

function TimeStepper({ label, value, max, onChange }: {
  label: string; value: number; max: number; onChange: (value: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const changeRef = useRef(onChange);
  const valueRef = useRef(value);
  const [draft, setDraft] = useState(String(value).padStart(2, '0'));
  useEffect(() => {
    changeRef.current = onChange;
    valueRef.current = value;
  }, [onChange, value]);
  useEffect(() => { setDraft(String(value).padStart(2, '0')); }, [value]);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      if (event.deltaY) changeRef.current((valueRef.current + (event.deltaY > 0 ? 1 : max) + max + 1) % (max + 1));
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  }, [max]);
  const step = (delta: number) => onChange((value + delta + max + 1) % (max + 1));
  const commit = () => {
    const parsed = Number(draft);
    const next = draft.trim() && Number.isInteger(parsed) ? Math.max(0, Math.min(max, parsed)) : value;
    onChange(Number(next));
    setDraft(String(next).padStart(2, '0'));
  };
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-xs text-slate-400">{label}</span>
      <div ref={ref} className="flex w-16 flex-col items-center rounded-xl border border-[#343d50] bg-[#0f131b]">
        <button type="button" aria-label={label + ' вгору'} onClick={() => step(1)} className="flex w-full justify-center p-1 text-indigo-300"><ChevronUp className="h-4 w-4" /></button>
        <input aria-label={label} inputMode="numeric" value={draft} maxLength={2}
          onChange={(event) => setDraft(event.target.value.replace(/\D/g, ''))}
          onBlur={commit} onKeyDown={(event) => {
            if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
              event.preventDefault(); step(event.key === 'ArrowUp' ? 1 : -1);
            }
            if (event.key === 'Enter') { event.preventDefault(); commit(); event.currentTarget.blur(); }
          }} className="w-full bg-transparent text-center text-xl font-semibold tabular-nums text-white outline-none" />
        <button type="button" aria-label={label + ' вниз'} onClick={() => step(-1)} className="flex w-full justify-center p-1 text-indigo-300"><ChevronDown className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export function ReminderCalendar({ value, onChange }: Props) {
  const [month, setMonth] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1));
  const year = month.getFullYear();
  const index = month.getMonth();
  const first = (month.getDay() + 6) % 7;
  const days = new Date(year, index + 1, 0).getDate();
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const selectMonth = (nextYear: number, nextMonth: number) => {
    const next = new Date(nextYear, nextMonth, 1);
    const last = new Date(nextYear, nextMonth + 1, 0).getDate();
    const selected = new Date(nextYear, nextMonth, Math.min(value.getDate(), last), value.getHours(), value.getMinutes());
    if (selected.getTime() < todayStart) selected.setDate(today.getDate());
    setMonth(next);
    onChange(selected);
  };
  const move = (delta: number) => {
    const next = new Date(year, index + delta, 1);
    selectMonth(next.getFullYear(), next.getMonth());
  };
  const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
  const setDay = (day: number) => onChange(new Date(year, index, day, value.getHours(), value.getMinutes()));
  const setTime = (hours: number, minutes: number) =>
    onChange(new Date(value.getFullYear(), value.getMonth(), value.getDate(), hours, minutes));
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#343d50] bg-[#10141d] p-3">
        <div className="mb-3 flex items-center justify-between gap-1">
          <button type="button" aria-label="Попередній місяць" disabled={month.getTime() <= currentMonth} onClick={() => move(-1)}
            className="rounded-lg p-2 text-slate-300 hover:bg-[#262d3d]"><ChevronLeft className="h-4 w-4" /></button>
          <div className="flex items-center gap-1 text-sm font-semibold text-white">
            <select aria-label="Місяць" value={index} onChange={(event) => selectMonth(year, Number(event.target.value))}
              className="max-w-32 rounded bg-[#10141d] p-1 capitalize outline-indigo-400">
              {months.map((name, i) => <option key={i} value={i} disabled={new Date(year, i + 1, 0).getTime() < todayStart}>{name}</option>)}
            </select>
            <select aria-label="Рік" value={year} onChange={(event) => {
              const nextYear = Number(event.target.value);
              selectMonth(nextYear, nextYear === today.getFullYear() ? Math.max(index, today.getMonth()) : index);
            }} className="rounded bg-[#10141d] p-1 outline-indigo-400">
              {Array.from({ length: 11 }, (_, i) => today.getFullYear() + i).map((option) =>
                <option key={option} value={option}>{option}</option>)}
            </select>
          </div>
          <button type="button" aria-label="Наступний місяць" onClick={() => move(1)}
            className="rounded-lg p-2 text-slate-300 hover:bg-[#262d3d]"><ChevronRight className="h-4 w-4" /></button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekdays.map((day) => <span key={day} className="py-1 text-xs text-slate-500">{day}</span>)}
          {Array.from({ length: first }, (_, i) => <span key={'blank-' + i} />)}
          {Array.from({ length: days }, (_, i) => {
            const day = i + 1;
            const date = new Date(year, index, day);
            const selected = value.getFullYear() === year && value.getMonth() === index && value.getDate() === day;
            return <button key={day} type="button" disabled={date.getTime() < todayStart} aria-pressed={selected}
              aria-label={date.toLocaleDateString('uk-UA', { dateStyle: 'full' })} onClick={() => setDay(day)}
              className={'h-9 rounded-lg text-sm tabular-nums disabled:opacity-25 ' +
                (selected ? 'bg-indigo-600 font-semibold text-white' : 'text-slate-200 hover:bg-[#262d3d]')}>{day}</button>;
          })}
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm text-slate-300">Час</p>
        <div className="flex items-center justify-center gap-3">
          <TimeStepper label="Години" value={value.getHours()} max={23} onChange={(hours) => setTime(hours, value.getMinutes())} />
          <span className="mt-5 text-xl text-slate-400">:</span>
          <TimeStepper label="Хвилини" value={value.getMinutes()} max={59} onChange={(minutes) => setTime(value.getHours(), minutes)} />
        </div>
      </div>
    </div>
  );
}
