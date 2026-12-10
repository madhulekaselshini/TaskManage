import { DEFAULT_TIME_ZONE } from "./time-zone.js";
import { getLocalDateKey } from "./weekly-work.js";

export const WEEKDAY_OPTIONS = [
  { value: 0, shortLabel: "Sun", label: "Sunday" },
  { value: 1, shortLabel: "Mon", label: "Monday" },
  { value: 2, shortLabel: "Tue", label: "Tuesday" },
  { value: 3, shortLabel: "Wed", label: "Wednesday" },
  { value: 4, shortLabel: "Thu", label: "Thursday" },
  { value: 5, shortLabel: "Fri", label: "Friday" },
  { value: 6, shortLabel: "Sat", label: "Saturday" },
];

export function formatRecurrenceWeekdays(weekdays = []) {
  if (!Array.isArray(weekdays) || weekdays.length === 0) {
    return "";
  }

  const labelByValue = new Map(WEEKDAY_OPTIONS.map((item) => [item.value, item.shortLabel]));
  return [...new Set(weekdays)]
    .filter((day) => labelByValue.has(day))
    .sort((a, b) => a - b)
    .map((day) => labelByValue.get(day))
    .join(", ");
}

export function getNextTaskDueDate(
  frequency,
  fromDate = null,
  completedAt = null,
  timeZone = DEFAULT_TIME_ZONE,
  recurrenceWeekdays = [],
) {
  if (frequency === "NONE") {
    return null;
  }

  const completionDay = completedAt
    ? getLocalDateKey(completedAt, timeZone)
    : null;
  const fallbackDay = completionDay ?? getLocalDateKey(new Date(), timeZone);
  const baseDate =
    fromDate instanceof Date && !Number.isNaN(fromDate.getTime())
      ? fromDate
      : new Date(`${fallbackDay}T00:00:00.000Z`);

  const allowedWeekdays =
    frequency === "CUSTOM"
      ? new Set(
          (Array.isArray(recurrenceWeekdays) ? recurrenceWeekdays : []).filter(
            (day) => Number.isInteger(day) && day >= 0 && day <= 6,
          ),
        )
      : null;

  if (frequency === "CUSTOM" && allowedWeekdays.size === 0) {
    throw new Error("Select at least one weekday for a custom repeating task.");
  }

  function addFrequency(from) {
    const year = from.getUTCFullYear();
    const month = from.getUTCMonth();
    const day = from.getUTCDate();

    if (frequency === "DAILY") {
      return new Date(Date.UTC(year, month, day + 1));
    }

    if (frequency === "WEEKLY") {
      return new Date(Date.UTC(year, month, day + 7));
    }

    if (frequency === "MONTHLY") {
      const nextMonth = new Date(Date.UTC(year, month + 1, 1));
      const lastDayOfNextMonth = new Date(
        Date.UTC(nextMonth.getUTCFullYear(), nextMonth.getUTCMonth() + 1, 0),
      ).getUTCDate();

      return new Date(
        Date.UTC(
          nextMonth.getUTCFullYear(),
          nextMonth.getUTCMonth(),
          Math.min(day, lastDayOfNextMonth),
        ),
      );
    }

    if (frequency === "CUSTOM") {
      for (let offset = 1; offset <= 7; offset += 1) {
        const candidate = new Date(Date.UTC(year, month, day + offset));
        if (allowedWeekdays.has(candidate.getUTCDay())) {
          return candidate;
        }
      }
    }

    throw new Error("Cannot calculate a due date for an unsupported frequency.");
  }

  let nextDueDate = addFrequency(baseDate);
  if (completionDay) {
    while (nextDueDate.toISOString().slice(0, 10) <= completionDay) {
      nextDueDate = addFrequency(nextDueDate);
    }
  }

  return nextDueDate;
}
