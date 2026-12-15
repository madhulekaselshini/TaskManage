import test from "node:test";
import assert from "node:assert/strict";
import { getCronEndpointUrls } from "../scripts/cron-endpoint-url.mjs";

const expectedUrls = {
  focusNotificationUrl: "https://taskmanage.example/api/cron/focus-notifications",
  taskReminderUrl: "https://taskmanage.example/api/cron/task-reminders",
};

test("derives both production endpoints with or without a trailing slash", () => {
  for (const suffix of ["", "/"]) {
    assert.deepEqual(
      getCronEndpointUrls(
        `https://taskmanage.example/api/cron/focus-notifications${suffix}`,
      ),
      expectedUrls,
    );
  }
});

test("drops query parameters and fragments when deriving cron endpoints", () => {
  assert.deepEqual(
    getCronEndpointUrls(
      "https://taskmanage.example/api/cron/focus-notifications/?token=ignored#section",
    ),
    expectedUrls,
  );
});

test("rejects HTTP, malformed, local, credentialed, and unexpected URLs", () => {
  for (const url of [
    "http://taskmanage.example/api/cron/focus-notifications",
    "not a URL",
    "https://localhost/api/cron/focus-notifications",
    "https://localhost./api/cron/focus-notifications",
    "https://127.0.0.1/api/cron/focus-notifications",
    "https://[::1]/api/cron/focus-notifications",
    "https://user:pass@taskmanage.example/api/cron/focus-notifications",
    "https://taskmanage.example/api/cron/other",
  ]) {
    assert.throws(() => getCronEndpointUrls(url));
  }
});
