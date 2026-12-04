export function getNextTaskDueDate(frequency, fromDate = new Date()) {
  if (frequency === "NONE") {
    return null;
  }

  const year = fromDate.getUTCFullYear();
  const month = fromDate.getUTCMonth();
  const day = fromDate.getUTCDate();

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
