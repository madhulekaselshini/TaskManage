"use client";

import { useEffect, useState } from "react";

async function requestAnalytics(taskId, signal) {
  const response = await fetch(`/api/tasks/${taskId}/analytics`, {
    cache: "no-store",
    signal,
  });
  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("The server returned an invalid analytics response.");
    }

    throw error;
  }

  if (!response.ok) {
    throw new Error(data?.error || "Could not load completion analytics.");
  }
  if (!Array.isArray(data.heatmap) || !Array.isArray(data.weeks)) {
    throw new Error("The server returned invalid completion analytics.");
  }

  return data;
}

function formatDate(dateKey, options = {}) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    month: options.month ?? "short",
    day: options.day ?? "numeric",
    ...(options.weekday ? { weekday: options.weekday } : {}),
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function intensityClass(count, maximum) {
  if (count === 0) return "bg-slate-100";
  const intensity = Math.ceil((count / maximum) * 4);
  return [
    "",
    "bg-emerald-200",
    "bg-emerald-300",
    "bg-emerald-500",
    "bg-emerald-700",
  ][intensity];
}

function formatWeekRange(week) {
  return `${formatDate(week.start)} – ${formatDate(week.end)}`;
}

export default function TaskCompletionAnalytics({ taskId, timeZone }) {
  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadAnalytics() {
      setIsLoading(true);
      setError("");
      try {
        setAnalytics(await requestAnalytics(taskId, controller.signal));
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name === "AbortError") {
          return;
        }

        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load completion analytics.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadAnalytics();
    return () => controller.abort();
  }, [taskId, retryKey]);

  const maxDailyCount = Math.max(
    1,
    ...(analytics?.heatmap.map((day) => day.count) ?? []),
  );
  const maxWeeklyCount = Math.max(
    1,
    ...(analytics?.weeks.map((week) => week.count) ?? []),
  );

  return (
    <section
      aria-labelledby="task-completion-analytics-heading"
      className="mt-8 rounded-2xl border border-slate-200 bg-card p-5 shadow-sm sm:p-6"
    >
      <header>
        <h2
          id="task-completion-analytics-heading"
          className="text-xl font-semibold text-slate-900"
        >
          Completion analytics
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Daily completion activity and four-week progress · {timeZone}
        </p>
      </header>

      {error ? (
        <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
          <button
            type="button"
            onClick={() => setRetryKey((current) => current + 1)}
            className="mt-3 rounded-lg bg-red-100 px-3 py-2 text-sm font-semibold text-red-800 hover:bg-red-200"
          >
            Try again
          </button>
        </div>
      ) : isLoading || !analytics ? (
        <p role="status" className="mt-5 rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-500">
          Loading completion analytics…
        </p>
      ) : (
        <>
          <div className="mt-6">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold text-slate-800">
                Last 30 days
              </h3>
              <span className="text-xs text-slate-500">
                Each square is one day
              </span>
            </div>
            <div
              role="group"
              aria-label="Task completions for the last 30 days"
              className="grid grid-cols-10 gap-2"
            >
              {analytics.heatmap.map((day) => (
                <span
                  key={day.date}
                  role="img"
                  title={`${formatDate(day.date, {
                    month: "long",
                    weekday: "long",
                  })}: ${day.count} ${day.count === 1 ? "completion" : "completions"}`}
                  aria-label={`${formatDate(day.date, {
                    month: "long",
                    weekday: "long",
                  })}: ${day.count} ${day.count === 1 ? "completion" : "completions"}`}
                  className={`aspect-square rounded-md ${intensityClass(
                    day.count,
                    maxDailyCount,
                  )}`}
                />
              ))}
            </div>
            <div className="mt-3 flex items-center justify-end gap-1.5 text-xs text-slate-500">
              <span>Less</span>
              {["bg-slate-100", "bg-emerald-200", "bg-emerald-300", "bg-emerald-500", "bg-emerald-700"].map((color) => (
                <span key={color} aria-hidden="true" className={`size-3 rounded-sm ${color}`} />
              ))}
              <span>More</span>
            </div>
          </div>

          <div className="mt-8">
            <h3 className="mb-4 font-semibold text-slate-800">
              Completions by week
            </h3>
            <div
              role="group"
              aria-label="Task completions by week for the last four weeks"
              className="grid grid-cols-4 gap-3"
            >
              {analytics.weeks.map((week) => (
                <div
                  key={week.start}
                  role="img"
                  className="flex min-w-0 flex-col items-center text-center"
                  aria-label={`${formatWeekRange(week)}: ${week.count} completions`}
                >
                  <span className="mb-2 text-sm font-semibold text-slate-800">
                    {week.count}
                  </span>
                  <span className="flex h-32 w-full items-end justify-center rounded-t-lg bg-slate-50">
                    <span
                      className="w-8 rounded-t-md bg-blue-600 transition-[height] duration-300 sm:w-12"
                      style={{
                        height: `${(week.count / maxWeeklyCount) * 100}%`,
                        minHeight: week.count > 0 ? "4px" : "0",
                      }}
                    />
                  </span>
                  <span className="mt-2 text-[11px] leading-tight text-slate-500 sm:text-xs">
                    {formatWeekRange(week)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
