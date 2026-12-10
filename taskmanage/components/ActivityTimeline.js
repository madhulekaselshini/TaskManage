"use client";

import { useEffect, useState } from "react";
import { formatRelativeTime } from "@/lib/relative-time";
import TaskStreakSummary from "./TaskStreakSummary";

const filters = [
  { id: "all", label: "All" },
  { id: "completions", label: "Completions" },
  { id: "milestones", label: "Milestones & Levels" },
  { id: "deleted", label: "Deleted / Restored" },
];

const eventLabels = {
  TASK_CREATED: "Created",
  TASK_UPDATED: "Updated",
  TASK_COMPLETED: "Completed",
  TASK_REOPENED: "Reopened",
  TASK_RESTORED: "Restored",
  TASK_ARCHIVED: "Archived",
  TASK_UNARCHIVED: "Unarchived",
  TASK_DELETED: "Deleted",
  NEXT_OCCURRENCE_CREATED: "Next occurrence scheduled",
  FOCUS_SESSION_FINISHED: "Focus session",
  ACHIEVEMENT_UNLOCKED: "Milestone unlocked",
  LEVEL_REACHED: "Level reached",
};

async function requestActivities(category, cursor, signal) {
  const params = new URLSearchParams({ view: "timeline", category });
  if (cursor) {
    params.set("cursor", cursor);
  }

  const response = await fetch(`/api/activity?${params}`, {
    cache: "no-store",
    signal,
  });
  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("The server returned an invalid timeline response.");
    }

    throw error;
  }

  if (!response.ok) {
    throw new Error(data?.error || "Could not load your activity timeline.");
  }
  if (!Array.isArray(data.activities)) {
    throw new Error("The server returned an invalid activity timeline.");
  }

  return data;
}

function formatDuration(seconds) {
  if (seconds < 60) {
    return `${seconds}s`;
  }

  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours > 0) {
    return remainingMinutes > 0
      ? `${hours}h ${remainingMinutes}m`
      : `${hours}h`;
  }

  return `${minutes}m`;
}

function formatEventDate(createdAt, timeZone) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(createdAt));
}

export default function ActivityTimeline({ tasks, timeZone, refreshKey = 0 }) {
  const [category, setCategory] = useState("all");
  const [activities, setActivities] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [progression, setProgression] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadTimeline() {
      setIsLoading(true);
      setError("");

      try {
        const result = await requestActivities(
          category,
          null,
          controller.signal,
        );
        setActivities(result.activities);
        setNextCursor(result.nextCursor);
        setProgression(result.progression);
        setNow(Date.now());
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name === "AbortError") {
          return;
        }

        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load your activity timeline.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadTimeline();
    return () => controller.abort();
  }, [category, refreshKey, retryKey]);

  async function loadMore() {
    if (!nextCursor || isLoadingMore) {
      return;
    }

    setIsLoadingMore(true);
    setError("");
    try {
      const result = await requestActivities(category, nextCursor);
      setActivities((current) => [...current, ...result.activities]);
      setNextCursor(result.nextCursor);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load more activity.",
      );
    } finally {
      setIsLoadingMore(false);
    }
  }

  return (
    <div className="mt-6 space-y-5">
      <TaskStreakSummary
        tasks={tasks}
        timeZone={timeZone}
        currentStreak={progression?.currentStreak}
        longestStreak={progression?.longestStreak}
      />

      <section
        aria-labelledby="activity-timeline-heading"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-card shadow-sm"
      >
        <header className="border-b border-slate-100 px-5 py-5 sm:px-6">
          <h2
            id="activity-timeline-heading"
            className="text-xl font-semibold text-slate-900"
          >
            Activity timeline
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Task progress, focus sessions, and earned milestones in {timeZone}.
          </p>
          <div
            aria-label="Filter activity timeline"
            className="mt-4 flex flex-wrap gap-2"
          >
            {filters.map((filter) => (
              <button
                key={filter.id}
                type="button"
                aria-pressed={category === filter.id}
                onClick={() => setCategory(filter.id)}
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
                  category === filter.id
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-card text-slate-600 hover:bg-slate-50"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </header>

        {error && (
          <div className="border-b border-red-100 bg-red-50 px-5 py-3 sm:px-6">
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
            {!isLoading && !isLoadingMore && (
              <button
                type="button"
                onClick={() => setRetryKey((current) => current + 1)}
                className="mt-2 text-sm font-semibold text-red-800 underline"
              >
                Try again
              </button>
            )}
          </div>
        )}

        {isLoading ? (
          <p role="status" className="px-5 py-10 text-center text-sm text-slate-500">
            Loading activity…
          </p>
        ) : activities.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">
            No activity matches this filter yet.
          </p>
        ) : (
          <ol className="divide-y divide-slate-100">
            {activities.map((activity) => (
              <li
                key={activity.id}
                className="flex items-start gap-3 px-5 py-4 sm:px-6"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    activity.type === "FOCUS_SESSION"
                      ? "bg-violet-100 text-violet-700"
                      : activity.type === "ACHIEVEMENT"
                        ? "bg-amber-100 text-amber-800"
                        : activity.action === "TASK_COMPLETED"
                          ? "bg-emerald-100 text-emerald-700"
                          : activity.action === "TASK_DELETED"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-blue-100 text-blue-700"
                  }`}
                >
                  {activity.type === "FOCUS_SESSION"
                    ? "F"
                    : activity.type === "ACHIEVEMENT"
                      ? "★"
                      : activity.action === "TASK_COMPLETED"
                        ? "✓"
                        : "•"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-sm font-semibold text-slate-800">
                      {eventLabels[activity.action] ?? "Activity"}
                    </span>
                    <time
                      dateTime={activity.createdAt}
                      title={formatEventDate(activity.createdAt, timeZone)}
                      className="text-xs text-slate-500"
                    >
                      {formatRelativeTime(activity.createdAt, now)}
                    </time>
                  </div>
                  <p className="mt-1 break-words text-sm text-slate-700">
                    {activity.title}
                  </p>
                  {activity.type === "FOCUS_SESSION" && (
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDuration(activity.elapsedSeconds)} focused
                      {activity.source === "MANUAL" ? " · Manually recorded" : ""}
                    </p>
                  )}
                  {activity.type === "ACHIEVEMENT" && activity.rewardXp > 0 && (
                    <p className="mt-1 text-xs font-medium text-amber-700">
                      +{activity.rewardXp} XP
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}

        {!isLoading && nextCursor && (
          <div className="border-t border-slate-100 px-5 py-4 text-center">
            <button
              type="button"
              onClick={loadMore}
              disabled={isLoadingMore}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {isLoadingMore ? "Loading…" : "Load older activity"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
