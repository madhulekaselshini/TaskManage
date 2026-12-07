import assert from "node:assert/strict";
import test from "node:test";
import {
  hasNotifiedFocusSession,
  notifyFocusSessionCompleted,
} from "./focus-alert-client.js";

test("notifies once per completed focus session and deduplicates repeats", async () => {
  const session = { id: "focus-alert-1", plannedDurationMinutes: 25 };

  assert.equal(hasNotifiedFocusSession(session.id), false);

  const firstPayload = await notifyFocusSessionCompleted(session);
  assert.deepEqual(firstPayload, {
    title: "TaskManage – Focus Session Completed!",
    body: "Your 25-minute focus session is over! Great work. Take a short break.",
    tag: "focus-session-focus-alert-1",
    url: "/",
  });
  assert.equal(hasNotifiedFocusSession(session.id), true);

  const secondPayload = await notifyFocusSessionCompleted(session);
  assert.equal(secondPayload, null);
});

test("ignores missing session identifiers when triggering completion alerts", async () => {
  assert.equal(await notifyFocusSessionCompleted(null), null);
  assert.equal(await notifyFocusSessionCompleted({ plannedDurationMinutes: 30 }), null);
});
