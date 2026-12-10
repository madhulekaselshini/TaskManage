import assert from "node:assert/strict";
import test from "node:test";
import {
  buildTaskCompletionAnalytics,
  getTaskCompletionAnalyticsRange,
} from "./task-completion-analytics.js";

test("builds a 30-day heatmap and four Monday-aligned weekly totals in user time", () => {
  const completions = [
    "2026-11-30T18:31:00.000Z",
    "2026-12-09T18:30:00.000Z",
    "2026-12-09T19:00:00.000Z",
    "2026-11-10T18:30:00.000Z",
    "2026-12-14T18:30:00.000Z",
  ];
  const analytics = buildTaskCompletionAnalytics(
    completions,
    "Asia/Kolkata",
    "2026-12-10",
  );

  assert.equal(analytics.heatmap.length, 30);
  assert.equal(analytics.heatmap[0].date, "2026-11-11");
  assert.equal(analytics.heatmap.at(-1).date, "2026-12-10");
  assert.equal(
    analytics.heatmap.find((day) => day.date === "2026-12-01").count,
    1,
  );
  assert.equal(
    analytics.heatmap.find((day) => day.date === "2026-12-10").count,
    2,
  );
  assert.deepEqual(
    analytics.weeks.map(({ start, count }) => [start, count]),
    [
      ["2026-11-16", 0],
      ["2026-11-23", 0],
      ["2026-11-30", 1],
      ["2026-12-07", 2],
    ],
  );
});

test("uses local-midnight boundaries across daylight-saving transitions", () => {
  const range = getTaskCompletionAnalyticsRange(
    "2026-03-08",
    "America/New_York",
  );

  assert.equal(range.start.toISOString(), "2026-02-07T05:00:00.000Z");
  assert.equal(range.end.toISOString(), "2026-03-09T04:00:00.000Z");
});

test("rejects invalid analytics date ranges", () => {
  assert.equal(
    buildTaskCompletionAnalytics([], "Not/A_Timezone", "2026-12-10"),
    null,
  );
  assert.equal(
    getTaskCompletionAnalyticsRange("2026-02-30", "UTC"),
    null,
  );
});
