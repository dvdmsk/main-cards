import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  UK_MONTHS,
  UK_WEEKDAYS,
  clampSelectedMonthDate,
  getMonthGridMeta,
  getStartOfDayTimestamp,
} from '../../lib/calendar';
import { TimeStepper } from './TimeStepper';

interface ReminderCalendarProps {
  value: Date;
  onChange: (value: Date) => void;
}

export function ReminderCalendar({ value, onChange }: ReminderCalendarProps) {
  const [month, setMonth] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1));
  const year = month.getFullYear();
  const index = month.getMonth();
  const { firstDayOffset, daysInMonth } = getMonthGridMeta(year, index);
  const today = new Date();
  const todayStart = getStartOfDayTimestamp(today);
  const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1).getTime();

  const selectMonth = (nextYear: number, nextMonth: number) => {
    setMonth(new Date(nextYear, nextMonth, 1));
    onChange(clampSelectedMonthDate(value, nextYear, nextMonth, today));
  };

  const move = (delta: number) => {
    const next = new Date(year, index + delta, 1);
    selectMonth(next.getFullYear(), next.getMonth());
  };

  const setDay = (day: number) =>
    onChange(new Date(year, index, day, value.getHours(), value.getMinutes()));
  const setTime = (hours: number, minutes: number) =>
    onChange(new Date(value.getFullYear(), value.getMonth(), value.getDate(), hours, minutes));

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#343d50] bg-[#10141d] p-3">
        <div className="mb-3 flex items-center justify-between gap-1">
          <button
            type="button"
            aria-label="Попередній місяць"
            disabled={month.getTime() <= currentMonth}
            onClick={() => move(-1)}
            className="rounded-lg p-2 text-slate-300 hover:bg-[#262d3d]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-1 text-sm font-semibold text-white">
            <select
              aria-label="Місяць"
              value={index}
              onChange={(event) => selectMonth(year, Number(event.target.value))}
              className="max-w-32 rounded bg-[#10141d] p-1 capitalize outline-indigo-400"
            >
              {UK_MONTHS.map((name, i) => (
                <option key={i} value={i} disabled={new Date(year, i + 1, 0).getTime() < todayStart}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label="Рік"
              value={year}
              onChange={(event) => {
                const nextYear = Number(event.target.value);
                selectMonth(
                  nextYear,
                  nextYear === today.getFullYear() ? Math.max(index, today.getMonth()) : index,
                );
              }}
              className="rounded bg-[#10141d] p-1 outline-indigo-400"
            >
              {Array.from({ length: 11 }, (_, i) => today.getFullYear() + i).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            aria-label="Наступний місяць"
            onClick={() => move(1)}
            className="rounded-lg p-2 text-slate-300 hover:bg-[#262d3d]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {UK_WEEKDAYS.map((day) => (
            <span key={day} className="py-1 text-xs text-slate-500">
              {day}
            </span>
          ))}
          {Array.from({ length: firstDayOffset }, (_, i) => (
            <span key={'blank-' + i} />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = i + 1;
            const date = new Date(year, index, day);
            const selected =
              value.getFullYear() === year &&
              value.getMonth() === index &&
              value.getDate() === day;
            return (
              <button
                key={day}
                type="button"
                disabled={date.getTime() < todayStart}
                aria-pressed={selected}
                aria-label={date.toLocaleDateString('uk-UA', { dateStyle: 'full' })}
                onClick={() => setDay(day)}
                className={
                  'h-9 rounded-lg text-sm tabular-nums disabled:opacity-25 ' +
                  (selected ? 'bg-indigo-600 font-semibold text-white' : 'text-slate-200 hover:bg-[#262d3d]')
                }
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm text-slate-300">Час</p>
        <div className="flex items-center justify-center gap-3">
          <TimeStepper
            label="Години"
            value={value.getHours()}
            max={23}
            onChange={(hours) => setTime(hours, value.getMinutes())}
          />
          <span className="mt-5 text-xl text-slate-400">:</span>
          <TimeStepper
            label="Хвилини"
            value={value.getMinutes()}
            max={59}
            onChange={(minutes) => setTime(value.getHours(), minutes)}
          />
        </div>
      </div>
    </div>
  );
}
