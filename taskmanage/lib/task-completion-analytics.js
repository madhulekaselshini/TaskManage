import {
  addCalendarDays,
  getLocalDateKey,
  getLocalDateRange,
  getMondayDateKey,
} from "./weekly-work.js";

export function buildTaskCompletionAnalytics(completions, timeZone, today) {
  if (!Array.isArray(completions)) {
    return null;
  }

  const weekStart = addCalendarDays(getMondayDateKey(today), -21);
  const heatmapStart = addCalendarDays(today, -29);
  const weekEnd = addCalendarDays(weekStart, 28);
  if (
    !weekStart ||
    !heatmapStart ||
    !weekEnd ||
    !getTaskCompletionAnalyticsRange(today, timeZone)
  ) {
    return null;
  }

  const countsByDate = new Map();
  for (const completion of completions) {
    const date = getLocalDateKey(completion, timeZone);
    if (date) {
      countsByDate.set(date, (countsByDate.get(date) ?? 0) + 1);
    }
  }

  const heatmap = Array.from({ length: 30 }, (_, index) => {
    const date = addCalendarDays(heatmapStart, index);
    return { date, count: countsByDate.get(date) ?? 0 };
  });
  const weeks = Array.from({ length: 4 }, (_, index) => {
    const start = addCalendarDays(weekStart, index * 7);
    const end = addCalendarDays(start, 6);
    const count = Array.from({ length: 7 }, (_, dayIndex) =>
      addCalendarDays(start, dayIndex),
    ).reduce((total, date) => total + (countsByDate.get(date) ?? 0), 0);

    return { start, end, count };
  });

  return { heatmap, weeks };
}

export function getTaskCompletionAnalyticsRange(today, timeZone) {
  const heatmapStart = addCalendarDays(today, -29);
  const weekStart = addCalendarDays(getMondayDateKey(today), -21);
  const weekEnd = addCalendarDays(weekStart, 28);
  const start = getLocalDateRange(heatmapStart, timeZone);
  const end = getLocalDateRange(weekEnd, timeZone);

  if (!heatmapStart || !weekStart || !weekEnd || !start || !end) {
    return null;
  }

  return { start: start.start, end: end.start };
}
