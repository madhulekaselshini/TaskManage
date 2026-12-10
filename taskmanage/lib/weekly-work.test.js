import assert from "node:assert/strict";
import test from "node:test";
import {
  getLocalDateKey,
  getLocalWeekRange,
  getMondayDateKey,
  summarizeWeeklyWork,
} from "./weekly-work.js";

test("builds a Monday-to-Monday range using the selected local time zone", () => {
  const range = getLocalWeekRange("2026-11-30", "Asia/Kolkata");

  assert.equal(range.start.toISOString(), "2026-11-29T18:30:00.000Z");
  assert.equal(range.end.toISOString(), "2026-12-06T18:30:00.000Z");
  assert.equal(range.weekEnd, "2026-12-07");
});

test("accounts for daylight-saving changes within a local week", () => {
  const range = getLocalWeekRange("2026-03-02", "America/New_York");

  assert.equal(range.start.toISOString(), "2026-03-02T05:00:00.000Z");
  assert.equal(range.end.toISOString(), "2026-03-09T04:00:00.000Z");
});

test("rejects invalid dates, non-Mondays, and invalid time zones", () => {
  assert.equal(getLocalWeekRange("2026-11-31", "Asia/Kolkata"), null);
  assert.equal(getLocalWeekRange("2026-12-01", "Asia/Kolkata"), null);
  assert.equal(getLocalWeekRange("2026-11-30", "Not/A_Timezone"), null);
  assert.equal(getMondayDateKey("2026-12-06"), "2026-11-30");
});

test("groups timer sessions by the user's local date and manual sessions by recorded date", () => {
  const sessions = [
    {
      id: "timer-before-midnight",
      source: "TIMER",
      startedAt: "2026-11-30T18:29:00.000Z",
      elapsedSeconds: 3600,
      isCompleted: true,
    },
    {
      id: "timer-after-midnight",
      source: "TIMER",
      startedAt: "2026-11-30T18:31:00.000Z",
      elapsedSeconds: 3000,
      isCompleted: true,
    },
    {
      id: "manual-tuesday",
      source: "MANUAL",
      startedAt: "2026-12-02T10:00:00.000Z",
      manualDate: "2026-12-01",
      elapsedSeconds: 1800,
      isCompleted: true,
    },
    {
      id: "unchecked-timer",
      source: "TIMER",
      startedAt: "2026-12-02T10:00:00.000Z",
      elapsedSeconds: 2400,
      isCompleted: false,
    },
  ];

  const summary = summarizeWeeklyWork(
    "2026-11-30",
    "Asia/Kolkata",
    sessions,
  );

  assert.equal(getLocalDateKey("2026-11-30T18:31:00.000Z", "Asia/Kolkata"), "2026-12-01");
  assert.equal(summary.totalSeconds, 8400);
  assert.equal(summary.averageSeconds, 1200);
  assert.equal(summary.days[0].totalSeconds, 3600);
  assert.equal(summary.days[1].totalSeconds, 4800);
  assert.equal(summary.days[1].sessions.length, 2);
  assert.equal(summary.days[2].sessions.length, 1);
  assert.equal(summary.mostProductiveDay.date, "2026-12-01");
});

test("groups task completions by the user's local calendar date", () => {
  const summary = summarizeWeeklyWork(
    "2026-11-30",
    "Asia/Kolkata",
    [],
    [
      "2026-11-30T18:29:00.000Z",
      "2026-11-30T18:31:00.000Z",
      "2026-12-02T10:00:00.000Z",
    ],
  );

  assert.equal(summary.days[0].completionCount, 1);
  assert.equal(summary.days[1].completionCount, 1);
  assert.equal(summary.days[2].completionCount, 1);
  assert.equal(
    summary.days.reduce((total, day) => total + day.completionCount, 0),
    3,
  );
});
