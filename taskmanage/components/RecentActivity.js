"use client";

import { useEffect, useState } from "react";

const actionLabels = {
  TASK_CREATED: "Created task",
  TASK_UPDATED: "Updated task",
  TASK_COMPLETED: "Completed task",
  TASK_REOPENED: "Reopened task",
  TASK_DELETED: "Deleted task",
  NEXT_OCCURRENCE_CREATED: "Scheduled next occurrence",
};

function formatActivityTime(value) {
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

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

  useEffect(() => {
    const controller = new AbortController();

    async function loadActivities() {
      setIsLoading(true);
      setError("");

      try {
        setActivities(await getActivities(controller.signal));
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
              <p className="min-w-0 break-words text-sm text-slate-700">
                <span className="font-medium text-slate-900">
                  {actionLabels[activity.action] ?? "Updated task"}
                </span>
                <span>: {activity.taskTitle}</span>
              </p>
              <time
                dateTime={activity.createdAt}
                className="shrink-0 text-xs text-slate-500"
              >
                {formatActivityTime(activity.createdAt)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
