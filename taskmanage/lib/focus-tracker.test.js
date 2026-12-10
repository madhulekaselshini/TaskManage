import assert from "node:assert/strict";
import test from "node:test";
import {
  getElapsedFocusSeconds,
  getFocusDayRange,
  getFocusDayRangeForDate,
  getFocusSessionEndTime,
  hasFocusSessionExpired,
  validateFocusAction,
  validateFocusDuration,
  validateFocusSessionPatch,
  validateManualFocusDate,
} from "./focus-tracker.js";

test("accepts preferred and custom focus durations within the allowed range", () => {
  for (const duration of [5, 30, 50, 60, 240]) {
    assert.equal(validateFocusDuration(duration), true);
  }

  for (const duration of [4, 241, 30.5, "50", null]) {
    assert.equal(validateFocusDuration(duration), false);
  }
});

test("validates focus actions including optional task and project links", () => {
  assert.equal(
    validateFocusAction({
      action: "start",
      durationMinutes: 50,
      taskId: "task_1",
      projectId: "proj_1",
    }).error,
    undefined,
  );
  assert.equal(
    validateFocusAction({ action: "start", durationMinutes: 50, userId: "x" }).error,
    "Focus tracker data contains unsupported fields.",
  );
  assert.ok(validateFocusAction({ action: "unknown" }).error);
  assert.ok(validateFocusAction({ action: "toString" }).error);
  assert.equal(
    validateFocusAction({
      action: "add-manual-block",
      date: "2026-12-05",
      durationMinutes: 45,
      projectId: "proj_1",
    }).error,
    undefined,
  );
  assert.ok(
    validateFocusAction({
      action: "add-manual-block",
      date: "2026-12-05",
      durationMinutes: 999,
    }).error,
  );
  assert.ok(
    validateFocusAction({
      action: "add-manual-block",
      date: "2026-02-31",
    }).error,
  );
});

test("validates focus session edits for manual and timer entries", () => {
  const now = new Date("2026-12-05T10:00:00.000Z");
  const manualSession = {
    source: "MANUAL",
    status: "FINISHED",
    plannedDurationMinutes: 30,
  };
  const timerSession = {
    source: "TIMER",
    status: "FINISHED",
    plannedDurationMinutes: 50,
  };

  const manualPatch = validateFocusSessionPatch(
    { durationMinutes: 45, manualDate: "2026-12-04", taskId: "t1", isCompleted: true },
    manualSession,
    "UTC",
    now,
  );
  assert.equal(manualPatch.data.elapsedSeconds, 2700);
  assert.equal(manualPatch.data.plannedDurationMinutes, 45);
  assert.equal(manualPatch.data.manualDate.toISOString(), "2026-12-04T00:00:00.000Z");

  const timerPatch = validateFocusSessionPatch(
    { durationMinutes: 25, projectId: null },
    timerSession,
    "UTC",
    now,
  );
  assert.equal(timerPatch.data.elapsedSeconds, 1500);
  assert.equal(timerPatch.data.plannedDurationMinutes, 50);

  assert.match(
    validateFocusSessionPatch({ manualDate: "2026-12-04" }, timerSession, "UTC", now).error,
    /manually recorded/,
  );
});

test("uses India Standard Time to find today's session range", () => {
  const { dateKey, start, end } = getFocusDayRange(
    new Date("2026-12-04T20:00:00.000Z"),
    "Asia/Kolkata",
  );

  assert.equal(dateKey, "2026-12-05");
  assert.equal(start.toISOString(), "2026-12-04T18:30:00.000Z");
  assert.equal(end.toISOString(), "2026-12-05T18:30:00.000Z");
  assert.equal(getFocusDayRangeForDate("2026-02-31", "Asia/Kolkata"), null);
});

test("counts only running time and caps it at the selected duration", () => {
  const session = {
    status: "RUNNING",
    plannedDurationMinutes: 50,
    elapsedSeconds: 120,
    activeSegmentStartedAt: new Date("2026-12-05T09:00:00.000Z"),
  };

  assert.equal(
    getElapsedFocusSeconds(session, new Date("2026-12-05T09:01:00.000Z")),
    180,
  );
  assert.equal(
    getElapsedFocusSeconds(session, new Date("2026-12-05T10:00:00.000Z")),
    3000,
  );
  assert.equal(hasFocusSessionExpired(session, new Date("2026-12-05T10:00:00.000Z")), true);
});

test("calculates the planned end time after a pause and resume", () => {
  const endTime = getFocusSessionEndTime({
    plannedDurationMinutes: 50,
    elapsedSeconds: 600,
    activeSegmentStartedAt: new Date("2026-12-05T09:10:00.000Z"),
  });

  assert.equal(endTime.toISOString(), "2026-12-05T09:50:00.000Z");
});

test("paused sessions do not expire while their timer is stopped", () => {
  const session = {
    status: "PAUSED",
    plannedDurationMinutes: 50,
    elapsedSeconds: 1800,
    activeSegmentStartedAt: null,
  };

  assert.equal(getElapsedFocusSeconds(session, new Date()), 1800);
  assert.equal(hasFocusSessionExpired(session, new Date()), false);
});

test("validates manual focus block dates and normalizes them for storage", () => {
  const now = new Date("2026-12-05T06:30:00.000Z");
  const result = validateManualFocusDate("2026-12-05", now);

  assert.equal(result.error, undefined);
  assert.equal(result.data.manualDate.toISOString(), "2026-12-05T00:00:00.000Z");
  assert.ok(validateManualFocusDate("2026-12-06", now).error);
});
