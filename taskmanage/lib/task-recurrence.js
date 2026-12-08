import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";
import { getLocalDateKey } from "@/lib/weekly-work";

export function getNextTaskDueDate(
  frequency,
  fromDate = new Date(),
  completedAt = null,
  timeZone = DEFAULT_TIME_ZONE,
) {
  if (frequency === "NONE") {
    return null;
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

    throw new Error("Cannot calculate a due date for an unsupported frequency.");
  }

  let nextDueDate = addFrequency(fromDate);
  if (completedAt) {
    const completionDay = getLocalDateKey(completedAt, timeZone);
    while (nextDueDate.toISOString().slice(0, 10) <= completionDay) {
      nextDueDate = addFrequency(nextDueDate);
    }
  }

  return nextDueDate;
}
