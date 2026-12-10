import assert from "node:assert/strict";
import test from "node:test";
import { formatRecurrenceWeekdays, getNextTaskDueDate } from "./task-recurrence.js";

test("calculates daily and weekly due dates across month boundaries", () => {
  const fromDate = new Date("2026-12-31T00:00:00.000Z");

  assert.equal(
    getNextTaskDueDate("DAILY", fromDate).toISOString(),
    "2027-01-01T00:00:00.000Z",
  );
  assert.equal(
    getNextTaskDueDate("WEEKLY", fromDate).toISOString(),
    "2027-01-07T00:00:00.000Z",
  );
});

test("clamps monthly due dates to the last day of shorter months", () => {
  assert.equal(
    getNextTaskDueDate("MONTHLY", new Date("2027-01-31T00:00:00.000Z")).toISOString(),
    "2027-02-28T00:00:00.000Z",
  );
  assert.equal(
    getNextTaskDueDate("MONTHLY", new Date("2028-01-31T00:00:00.000Z")).toISOString(),
    "2028-02-29T00:00:00.000Z",
  );
});

test("keeps daily recurrences on schedule when completed early or on the due date", () => {
  const scheduledDueDate = new Date("2026-12-08T00:00:00.000Z");

  assert.equal(
    getNextTaskDueDate(
      "DAILY",
      scheduledDueDate,
      new Date("2026-12-07T12:00:00.000Z"),
    ).toISOString(),
    "2026-12-09T00:00:00.000Z",
  );
  assert.equal(
    getNextTaskDueDate(
      "DAILY",
      scheduledDueDate,
      new Date("2026-12-08T12:00:00.000Z"),
    ).toISOString(),
    "2026-12-09T00:00:00.000Z",
  );
});

test("skips elapsed scheduled dates when completing recurring tasks late", () => {
  assert.equal(
    getNextTaskDueDate(
      "DAILY",
      new Date("2026-12-08T00:00:00.000Z"),
      new Date("2026-12-10T12:00:00.000Z"),
    ).toISOString(),
    "2026-12-11T00:00:00.000Z",
  );
  assert.equal(
    getNextTaskDueDate(
      "WEEKLY",
      new Date("2026-12-08T00:00:00.000Z"),
      new Date("2026-12-30T12:00:00.000Z"),
    ).toISOString(),
    "2027-01-05T00:00:00.000Z",
  );
  assert.equal(
    getNextTaskDueDate(
      "MONTHLY",
      new Date("2027-01-31T00:00:00.000Z"),
      new Date("2027-03-30T12:00:00.000Z"),
    ).toISOString(),
    "2027-04-28T00:00:00.000Z",
  );
});

test("calculates a following occurrence from the prior occurrence's scheduled date", () => {
  const firstDueDate = new Date("2026-12-08T00:00:00.000Z");
  const completedEarly = new Date("2026-12-07T12:00:00.000Z");
  const nextDueDate = getNextTaskDueDate(
    "DAILY",
    firstDueDate,
    completedEarly,
  );

  assert.equal(nextDueDate.toISOString(), "2026-12-09T00:00:00.000Z");
  assert.equal(
    getNextTaskDueDate(
      "DAILY",
      nextDueDate,
      new Date("2026-12-08T12:00:00.000Z"),
    ).toISOString(),
    "2026-12-10T00:00:00.000Z",
  );
});

test("calculates custom weekday schedules and handles habits without initial due date", () => {
  // 2026-12-09 is Wednesday (day 3); Mon/Wed/Fri = [1, 3, 5]
  const wed = new Date("2026-12-09T00:00:00.000Z");
  assert.equal(
    getNextTaskDueDate(
      "CUSTOM",
      wed,
      new Date("2026-12-09T12:00:00.000Z"),
      "UTC",
      [1, 3, 5],
    ).toISOString(),
    "2026-12-11T00:00:00.000Z",
  );
  assert.equal(
    getNextTaskDueDate(
      "CUSTOM",
      null,
      new Date("2026-12-11T12:00:00.000Z"),
      "UTC",
      [1, 3, 5],
    ).toISOString(),
    "2026-12-14T00:00:00.000Z",
  );
  assert.equal(formatRecurrenceWeekdays([5, 1, 3]), "Mon, Wed, Fri");
});
