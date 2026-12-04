import assert from "node:assert/strict";
import test from "node:test";
import { formatRelativeTime } from "./relative-time.js";

const now = Date.parse("2026-12-04T06:00:00.000Z");

test("formats recent past activity in minutes and hours", () => {
  assert.equal(formatRelativeTime(now - 15 * 60 * 1000, now), "15 mins ago");
  assert.equal(formatRelativeTime(now - 2 * 60 * 60 * 1000, now), "2 hours ago");
});

test("uses a just-now label for activity within a minute", () => {
  assert.equal(formatRelativeTime(now - 30 * 1000, now), "just now");
});

test("describes future timestamps and invalid dates safely", () => {
  assert.equal(formatRelativeTime(now + 15 * 60 * 1000, now), "in 15 mins");
  assert.equal(formatRelativeTime("not a date", now), "unknown time");
});
