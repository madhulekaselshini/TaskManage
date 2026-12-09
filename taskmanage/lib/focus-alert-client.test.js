import assert from "node:assert/strict";
import test from "node:test";
import {
  hasNotifiedFocusSession,
  LOCAL_FOCUS_ALERTS_KEY,
  notifyFocusSessionCompleted,
} from "./focus-alert-client.js";

function mockBrowserFocusPreference(enabled) {
  const previousWindow = globalThis.window;
  const storedSessionIds = [];
  globalThis.window = {
    localStorage: {
      getItem(key) {
        return key === LOCAL_FOCUS_ALERTS_KEY && enabled ? "enabled" : null;
      },
    },
    sessionStorage: {
      getItem() {
        return JSON.stringify(storedSessionIds);
      },
      setItem(_key, value) {
        storedSessionIds.splice(0, storedSessionIds.length, ...JSON.parse(value));
      },
    },
  };

  return () => {
    if (previousWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = previousWindow;
    }
  };
}

test("notifies once per completed focus session and deduplicates repeats", async (t) => {
  const restoreWindow = mockBrowserFocusPreference(true);
  t.after(restoreWindow);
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

test("does not notify when the local Focus alert preference is disabled", async (t) => {
  const restoreWindow = mockBrowserFocusPreference(false);
  t.after(restoreWindow);

  const session = { id: "focus-alert-opted-out", plannedDurationMinutes: 25 };
  assert.equal(await notifyFocusSessionCompleted(session), null);
  assert.equal(hasNotifiedFocusSession(session.id), false);
});

test("ignores missing session identifiers when triggering completion alerts", async (t) => {
  const restoreWindow = mockBrowserFocusPreference(true);
  t.after(restoreWindow);

  assert.equal(await notifyFocusSessionCompleted(null), null);
  assert.equal(await notifyFocusSessionCompleted({ plannedDurationMinutes: 30 }), null);
});
