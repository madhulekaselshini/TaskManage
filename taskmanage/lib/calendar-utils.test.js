import assert from "node:assert/strict";
import test from "node:test";
import { formatCalendarDateKey, getMonthCalendarDates } from "./calendar-utils.js";

test("builds a Sunday-first monthly grid spanning adjacent months", () => {
  const dates = getMonthCalendarDates(2026, 11);

  assert.equal(dates.length, 35);
  assert.equal(formatCalendarDateKey(dates[0]), "2026-11-29");
  assert.equal(formatCalendarDateKey(dates[2]), "2026-12-01");
  assert.equal(formatCalendarDateKey(dates.at(-1)), "2027-01-02");
});

test("keeps a five-week grid for a short month", () => {
  const dates = getMonthCalendarDates(2026, 1);

  assert.equal(dates.length, 35);
  assert.equal(formatCalendarDateKey(dates[0]), "2026-02-01");
  assert.equal(formatCalendarDateKey(dates.at(-1)), "2026-03-07");
});
