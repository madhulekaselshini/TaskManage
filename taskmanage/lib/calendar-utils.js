export function formatCalendarDateKey(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function getMonthCalendarDates(year, month) {
  const firstWeekday = new Date(Date.UTC(year, month, 1, 12)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0, 12)).getUTCDate();
  const numberOfWeeks = Math.max(
    5,
    Math.ceil((firstWeekday + daysInMonth) / 7),
  );

  return Array.from(
    { length: numberOfWeeks * 7 },
    (_, index) =>
      new Date(Date.UTC(year, month, index - firstWeekday + 1, 12)),
  );
}
