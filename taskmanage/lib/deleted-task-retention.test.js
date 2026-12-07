import assert from "node:assert/strict";
import test from "node:test";
import {
  DELETED_TASK_RETENTION_MS,
  getDeletedTaskCutoff,
  getDeletedTaskExpiresAt,
  isDeletedTaskExpired,
} from "./deleted-task-retention.js";

test("deleted-task history expires exactly 24 hours after deletion", () => {
  const deletedAt = new Date("2026-12-07T04:30:00.000Z");
  const expiresAt = getDeletedTaskExpiresAt(deletedAt);

  assert.equal(expiresAt.toISOString(), "2026-12-08T04:30:00.000Z");
  assert.equal(expiresAt.getTime() - deletedAt.getTime(), DELETED_TASK_RETENTION_MS);
  assert.equal(
    isDeletedTaskExpired(
      deletedAt,
      new Date(expiresAt.getTime() - 1),
    ),
    false,
  );
  assert.equal(isDeletedTaskExpired(deletedAt, expiresAt), true);
});

test("expired-task cleanup cutoff is scoped to the exact retention period", () => {
  const now = new Date("2026-12-08T04:30:00.000Z");

  assert.equal(
    getDeletedTaskCutoff(now).toISOString(),
    "2026-12-07T04:30:00.000Z",
  );
  assert.equal(
    isDeletedTaskExpired(getDeletedTaskCutoff(now), now),
    true,
  );
});
