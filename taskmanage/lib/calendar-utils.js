export function formatCalendarDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function getMonthCalendarDates(year, month) {
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const numberOfWeeks = Math.max(
    5,
    Math.ceil((firstWeekday + daysInMonth) / 7),
  );

  return Array.from(
    { length: numberOfWeeks * 7 },
    (_, index) => new Date(year, month, index - firstWeekday + 1),
  );
}
