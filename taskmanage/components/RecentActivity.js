"use client";

import { useEffect, useState } from "react";
import { formatRelativeTime } from "@/lib/relative-time";

const actionLabels = {
  TASK_CREATED: "Created",
  TASK_UPDATED: "Updated",
  TASK_COMPLETED: "Completed",
  TASK_REOPENED: "Reopened",
  TASK_DELETED: "Deleted",
  NEXT_OCCURRENCE_CREATED: "Scheduled next occurrence",
};

async function getActivities(signal) {
  const response = await fetch("/api/activity", { signal });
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

export default function RecentActivity({ refreshKey }) {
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
      className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2
            id="recent-activity-heading"
            className="font-semibold text-slate-900"
          >
            Recent activity
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Your 10 latest task actions
          </p>
        </div>
      </div>

      {isLoading ? (
        <p role="status" className="mt-4 text-sm text-slate-500">
          Loading recent activity...
        </p>
      ) : error ? (
        <div className="mt-4">
          <p role="alert" className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => setRetryKey((current) => current + 1)}
            className="mt-2 text-sm font-semibold text-blue-700 hover:text-blue-800"
          >
            Try again
          </button>
        </div>
      ) : activities.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">
          No activity yet. Task actions will appear here.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-200">
          {activities.map((activity) => (
            <li
              key={activity.id}
              className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="min-w-0">
                <time
                  dateTime={activity.createdAt}
                  title={new Date(activity.createdAt).toLocaleString()}
                  className="text-sm font-medium text-slate-900"
                >
                  {actionLabels[activity.action] ?? "Updated"}{" "}
                  {formatRelativeTime(activity.createdAt, now)}
                </time>
                <p className="mt-1 break-words text-sm text-slate-600">
                  {activity.taskTitle}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
