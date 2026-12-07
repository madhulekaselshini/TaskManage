import assert from "node:assert/strict";
import test from "node:test";
import {
  buildFocusCompletionNotification,
  getFocusExpectedCompletionAt,
  getFocusResumeSchedule,
} from "./focus-notifications.js";

test("calculates a focus session completion time from its start and duration", () => {
  assert.equal(
    getFocusExpectedCompletionAt(
      new Date("2026-12-07T10:00:00.000Z"),
      10,
    ).toISOString(),
    "2026-12-07T10:10:00.000Z",
  );
});

test("reschedules a resumed session for its remaining duration", () => {
  const schedule = getFocusResumeSchedule(
    { plannedDurationMinutes: 50, elapsedSeconds: 20 * 60 },
    new Date("2026-12-07T10:30:00.000Z"),
    true,
  );

  assert.equal(
    schedule.expectedCompletionAt.toISOString(),
    "2026-12-07T11:00:00.000Z",
  );
  assert.equal(schedule.notificationStatus, "PENDING");
});

test("does not schedule a resumed session when focus notifications are disabled", () => {
  const schedule = getFocusResumeSchedule(
    { plannedDurationMinutes: 30, elapsedSeconds: 10 * 60 },
    new Date("2026-12-07T10:30:00.000Z"),
    false,
  );

  assert.equal(schedule.notificationStatus, "NOT_SCHEDULED");
});

test("builds a session-specific notification with the selected duration", () => {
  assert.deepEqual(
    buildFocusCompletionNotification({
      id: "session-10",
      plannedDurationMinutes: 10,
    }),
    {
      title: "TaskManage – Focus Session Completed!",
      body: "Your 10-minute focus session is over! Great work. Take a short break.",
      tag: "focus-session-session-10",
      url: "/",
    },
  );
});
