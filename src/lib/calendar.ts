export const UK_MONTHS = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat('uk-UA', { month: 'long' }).format(new Date(2024, index, 1)),
);

export const UK_WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

export function getStartOfDayTimestamp(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function getMonthGridMeta(year: number, monthIndex: number) {
  const firstDayOffset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  return { firstDayOffset, daysInMonth };
}

export function clampSelectedMonthDate(
  currentValue: Date,
  nextYear: number,
  nextMonth: number,
  now = new Date(),
): Date {
  const lastDay = new Date(nextYear, nextMonth + 1, 0).getDate();
  const selected = new Date(
    nextYear,
    nextMonth,
    Math.min(currentValue.getDate(), lastDay),
    currentValue.getHours(),
    currentValue.getMinutes(),
  );
  if (selected.getTime() < getStartOfDayTimestamp(now)) {
    selected.setDate(now.getDate());
  }
  return selected;
}
