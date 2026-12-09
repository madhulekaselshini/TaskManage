import assert from "node:assert/strict";
import test from "node:test";
import {
  buildReminderNotification,
  getReminderDueDate,
  isValidPushSubscription,
  shouldSendImmediateReminder,
} from "./task-reminders.js";

test("gets tomorrow using the supplied calendar time zone", () => {
  assert.equal(
    getReminderDueDate(new Date("2026-12-02T18:45:00.000Z"), "Asia/Kolkata"),
    "2026-12-04",
  );
  assert.equal(
    getReminderDueDate(new Date("2026-12-02T03:30:00.000Z"), "Asia/Kolkata"),
    "2026-12-03",
  );
});

test("sends a late-created task reminder during or after the scheduled hour", () => {
  const dueTomorrow = new Date("2026-12-04T00:00:00.000Z");
  assert.equal(
    shouldSendImmediateReminder(
      dueTomorrow,
      new Date("2026-12-03T02:59:00.000Z"),
      "Asia/Kolkata",
    ),
    false,
  );
  assert.equal(
    shouldSendImmediateReminder(
      dueTomorrow,
      new Date("2026-12-03T03:00:00.000Z"),
      "Asia/Kolkata",
    ),
    true,
  );
});

test("formats a browser push reminder", () => {
  assert.deepEqual(
    buildReminderNotification({
      title: "Submit report",
      dueDate: "2026-12-03",
    }),
    {
      title: "Task due tomorrow",
      body: "Submit report is due on 3 Dec 2026.",
      url: "/",
    },
  );
});

test("accepts HTTPS browser push endpoints but rejects arbitrary URLs", () => {
  assert.equal(
    isValidPushSubscription({
      endpoint: "https://fcm.googleapis.com/fcm/send/token",
      keys: { p256dh: "public_key", auth: "auth_key" },
    }),
    true,
  );
  assert.equal(
    isValidPushSubscription({
      endpoint: "http://127.0.0.1/admin",
      keys: { p256dh: "public_key", auth: "auth_key" },
    }),
    false,
  );
});
