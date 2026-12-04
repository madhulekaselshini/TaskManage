import assert from "node:assert/strict";
import test from "node:test";
import { getNextTaskDueDate } from "./task-recurrence.js";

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
