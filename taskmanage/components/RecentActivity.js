"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatRelativeTime } from "@/lib/relative-time";

const actionStyles = {
  TASK_CREATED: {
    label: "Created",
    icon: "M12 5v14m-7-7h14",
    color: "bg-blue-100 text-blue-700",
  },
  TASK_UPDATED: {
    label: "Updated",
    icon: "m16 4 4 4M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Z",
    color: "bg-amber-100 text-amber-700",
  },
  TASK_COMPLETED: {
    label: "Completed",
    icon: "m5 12 4 4L19 6",
    color: "bg-emerald-100 text-emerald-700",
  },
  TASK_REOPENED: {
    label: "Reopened",
    icon: "M4 11a8 8 0 0 1 13.7-5.7L20 8m0-5v5h-5M20 13a8 8 0 0 1-13.7 5.7L4 16m0 5v-5h5",
    color: "bg-amber-100 text-amber-700",
  },
  TASK_RESTORED: {
    label: "Restored",
    icon: "M3 12a9 9 0 1 0 2.64-6.36L3 8m0-5v5h5",
    color: "bg-blue-100 text-blue-700",
  },
  TASK_ARCHIVED: {
    label: "Archived",
    icon: "M3 4h18v4H3zM5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8m-9 4h4",
    color: "bg-slate-100 text-slate-700",
  },
  TASK_UNARCHIVED: {
    label: "Unarchived",
    icon: "M3 4h18v4H3zM5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8m-7 8v-5m-2 2 2-2 2 2",
    color: "bg-blue-100 text-blue-700",
  },
  TASK_DELETED: {
    label: "Deleted",
    icon: "M3 6h18m-2 0-.9 14H5.9L5 6m4 0V4h6v2m-5 4v6m4-6v6",
    color: "bg-rose-100 text-rose-700",
  },
  NEXT_OCCURRENCE_CREATED: {
    label: "Scheduled next occurrence",
    icon: "M20 7v5h-5M4 17v-5h5m-4-1a8 8 0 0 1 13.7-5.7L20 7m-16 10 1.3 1.7A8 8 0 0 0 19 13",
    color: "bg-violet-100 text-violet-700",
  },
};

const fallbackActionStyle = {
  label: "Updated",
  icon: "M12 5v14m-7-7h14",
  color: "bg-slate-100 text-slate-700",
};

async function getActivities(signal) {
  const response = await fetch("/api/activity", {
    cache: "no-store",
    signal,
  });
  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("The server returned an invalid activity response.");
    }

    throw error;
  }

  if (!response.ok) {
    throw new Error(data?.error || "Could not load recent activity.");
  }
  if (!Array.isArray(data.activities)) {
    throw new Error("The server returned an invalid activity list.");
  }

  return data.activities;
}

export default function RecentActivity({ refreshKey, timeZone }) {
  const [activities, setActivities] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const controller = new AbortController();

    async function loadActivities() {
      setIsLoading(true);
      setError("");

      try {
        setActivities(await getActivities(controller.signal));
        setNow(Date.now());
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name === "AbortError") {
          return;
        }

        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load recent activity.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadActivities();
    return () => controller.abort();
  }, [refreshKey, retryKey]);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <section
      aria-labelledby="recent-activity-heading"
      className="recent-activity mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-card shadow-sm"
    >
      <div className="recent-activity-header flex items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="recent-activity-icon flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-5"
            >
              <path d="M3 12h4l3-8 4 16 3-8h4" />
            </svg>
          </span>
          <div>
            <h2
              id="recent-activity-heading"
              className="font-semibold text-slate-900"
            >
              Recent activity
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              A quick look at your latest task progress
            </p>
          </div>
        </div>
        <Link href="/timeline" className="rounded-full border border-subtle bg-card px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-surface">
          View timeline
        </Link>
      </div>

      {isLoading ? (
        <div role="status" className="space-y-3 p-5 sm:p-6">
          <span className="sr-only">Loading recent activity...</span>
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="recent-activity-loading-card flex animate-pulse items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4"
            >
              <span className="recent-activity-skeleton size-10 shrink-0 rounded-full bg-slate-200" />
              <span className="flex-1 space-y-2">
                <span className="recent-activity-skeleton block h-3 w-28 rounded bg-slate-200" />
                <span className="recent-activity-skeleton block h-3 w-2/3 rounded bg-slate-200" />
              </span>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="p-5 sm:p-6">
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
          <button
            type="button"
            onClick={() => setRetryKey((current) => current + 1)}
            className="mt-3 rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
          >
            Try again
          </button>
        </div>
      ) : activities.length === 0 ? (
        <div className="flex flex-col items-center px-5 py-10 text-center sm:px-6">
          <span className="recent-activity-empty-icon flex size-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-6"
            >
              <path d="M12 8v4l2.5 2.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>
          </span>
          <p className="recent-activity-title mt-3 font-medium text-slate-800">
            Your activity will show up here
          </p>
          <p className="recent-activity-muted mt-1 text-sm text-slate-500">
            Create or update a task to get started.
          </p>
        </div>
      ) : (
        <ul className="space-y-3 p-4 sm:p-5">
          {activities.map((activity) => {
            const style = actionStyles[activity.action] ?? fallbackActionStyle;

            return (
              <li
                key={activity.id}
                className="recent-activity-item flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition-colors hover:border-slate-200 hover:bg-card sm:gap-4 sm:p-4"
              >
                <span
                  aria-hidden="true"
                  className={`recent-activity-badge flex size-10 shrink-0 items-center justify-center rounded-full ${style.color}`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-5"
                  >
                    <path d={style.icon} />
                  </svg>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span
                      className={`recent-activity-badge rounded-full px-2.5 py-1 text-xs font-semibold ${style.color}`}
                    >
                      {style.label}
                    </span>
                    <time
                      dateTime={activity.createdAt}
                      title={new Intl.DateTimeFormat(undefined, {
                        timeZone,
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(activity.createdAt))}
                      className="recent-activity-muted text-xs font-medium text-slate-500"
                    >
                      {formatRelativeTime(activity.createdAt, now)}
                    </time>
                  </div>
                  <p className="recent-activity-title mt-1.5 break-words text-sm font-semibold text-slate-800">
                    {activity.taskTitle}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
