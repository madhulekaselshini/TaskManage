"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  addCalendarDays,
  getLocalDateKey,
  getMondayDateKey,
  summarizeWeeklyWork,
} from "@/lib/weekly-work";

function formatFocusTime(seconds) {
  if (seconds < 60) {
    return `${seconds}s`;
  }

  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours === 0) {
    return `${remainingMinutes}m`;
  }
  if (remainingMinutes === 0) {
    return `${hours}h`;
  }

  return `${hours}h ${remainingMinutes}m`;
}

function dateFromKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function formatWeekRange(weekStart, weekEnd) {
  const endDate = addCalendarDays(weekEnd, -1);
  const start = dateFromKey(weekStart);
  const end = dateFromKey(endDate);
  const rangeOptions = { timeZone: "UTC", month: "long", day: "numeric" };
  const startLabel = new Intl.DateTimeFormat(undefined, rangeOptions).format(start);
  const endLabel = new Intl.DateTimeFormat(undefined, rangeOptions).format(end);
  const startYear = new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    year: "numeric",
  }).format(start);
  const endYear = new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    year: "numeric",
  }).format(end);

  return startYear === endYear
    ? `${startLabel} – ${endLabel}, ${endYear}`
    : `${startLabel}, ${startYear} – ${endLabel}, ${endYear}`;
}

function formatDayName(dateKey, weekday = "short") {
  return new Intl.DateTimeFormat(undefined, { timeZone: "UTC", weekday }).format(
    dateFromKey(dateKey),
  );
}

function formatDate(dateKey) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(dateFromKey(dateKey));
}

function formatClockTime(value, timeZone) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

async function requestWeeklySessions(weekStart, signal) {
  const params = new URLSearchParams({ weekStart });
  const response = await fetch(`/api/focus/weekly?${params}`, {
    cache: "no-store",
    signal,
  });
  let data;

  try {
    data = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("The server returned an invalid weekly insights response.");
    }

    throw error;
  }

  if (!response.ok) {
    throw new Error(data?.error || "Could not load weekly work insights.");
  }
  if (!Array.isArray(data.sessions) || !Array.isArray(data.completions)) {
    throw new Error("The server returned invalid weekly work trends.");
  }

  return data;
}

export default function WeeklyWorkInsights({ refreshKey = 0, timeZone = "UTC" }) {
  const [now, setNow] = useState(() => new Date());
  const [weekOverride, setWeekOverride] = useState("");
  const [selectedDateOverride, setSelectedDateOverride] = useState("");
  const todayDate = getLocalDateKey(now, timeZone) ?? "";
  const currentWeekStart = getMondayDateKey(todayDate) ?? "";
  const weekStart = weekOverride || currentWeekStart;
  const selectedDate =
    selectedDateOverride ||
    (weekStart === currentWeekStart ? todayDate : weekStart);
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!weekStart || !timeZone) {
      return undefined;
    }

    const controller = new AbortController();

    async function loadWeek() {
      setIsLoading(true);
      setError("");

      try {
        const weeklyWork = await requestWeeklySessions(
          weekStart,
          controller.signal,
        );
        const result = summarizeWeeklyWork(
          weekStart,
          timeZone,
          weeklyWork.sessions,
          weeklyWork.completions,
        );
        if (!result) {
          throw new Error("Could not summarize the selected week.");
        }

        setSummary(result);
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name === "AbortError") {
          return;
        }

        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load weekly work insights.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadWeek();
    return () => controller.abort();
  }, [weekStart, timeZone, refreshKey, retryKey]);

  const selectedDay = useMemo(
    () => summary?.days.find((day) => day.date === selectedDate) ?? null,
    [selectedDate, summary],
  );
  const completedSelectedSessions = useMemo(
    () =>
      selectedDay?.sessions.filter(
        (session) => session.isCompleted && session.elapsedSeconds > 0,
      ) ?? [],
    [selectedDay],
  );
  const timerSessions = useMemo(
    () =>
      completedSelectedSessions.filter((session) => session.source === "TIMER"),
    [completedSelectedSessions],
  );
  const manualSessions = useMemo(
    () =>
      completedSelectedSessions.filter((session) => session.source === "MANUAL"),
    [completedSelectedSessions],
  );
  const manualFocusSeconds = useMemo(
    () =>
      manualSessions.reduce(
        (total, session) => total + session.elapsedSeconds,
        0,
      ),
    [manualSessions],
  );
  const chartMaximumHours = useMemo(() => {
    const maximumSeconds = Math.max(
      0,
      ...(summary?.days.map((day) => day.totalSeconds) ?? []),
    );
    return Math.max(8, Math.ceil(maximumSeconds / 7200) * 2);
  }, [summary]);
  const chartTicks = useMemo(
    () =>
      Array.from(
        { length: chartMaximumHours / 2 + 1 },
        (_, index) => chartMaximumHours - index * 2,
      ),
    [chartMaximumHours],
  );
  const chartMaximumCompletions = useMemo(
    () =>
      Math.max(1, ...(summary?.days.map((day) => day.completionCount) ?? [])),
    [summary],
  );

  function navigateToPreviousWeek() {
    const previousWeek = addCalendarDays(weekStart, -7);
    setWeekOverride(previousWeek);
    setSelectedDateOverride(previousWeek);
  }

  function returnToCurrentWeek() {
    setWeekOverride("");
    setSelectedDateOverride("");
  }

  const weekLabel =
    summary && timeZone
      ? formatWeekRange(summary.weekStart, summary.weekEnd)
      : "Loading week...";

  return (
    <section
      aria-labelledby="weekly-work-insights-heading"
      className="weekly-work-insights mt-8 rounded-2xl border border-slate-200 bg-card p-5 shadow-sm sm:p-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="weekly-work-insights-heading"
            className="text-xl font-semibold text-slate-900"
          >
            Weekly work insights
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Your weekly work activity · {weekLabel}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={navigateToPreviousWeek}
            disabled={!weekStart || isLoading}
            aria-label="View previous week"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span aria-hidden="true">←</span>
            <span className="ml-2">Previous</span>
          </button>
          {weekStart && currentWeekStart && weekStart !== currentWeekStart && (
            <button
              type="button"
              onClick={returnToCurrentWeek}
              disabled={isLoading}
              className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:opacity-50"
            >
              This week
            </button>
          )}
        </div>
      </header>

      {error ? (
        <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
          <button
            type="button"
            onClick={() => setRetryKey((current) => current + 1)}
            className="mt-3 rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-700"
          >
            Try again
          </button>
        </div>
      ) : isLoading || !summary ? (
        <div
          role="status"
          className="mt-5 rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-500"
        >
          Loading weekly work insights...
        </div>
      ) : (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <article className="rounded-xl bg-violet-50 p-4">
              <p className="text-sm font-medium text-violet-800">
                Total focus time this week
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                {formatFocusTime(summary.totalSeconds)}
              </p>
            </article>
            <article className="rounded-xl bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-600">
                Daily average
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                {formatFocusTime(summary.averageSeconds)}
              </p>
            </article>
            <article className="rounded-xl bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-600">
                Tasks completed
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                {summary.days.reduce(
                  (total, day) => total + day.completionCount,
                  0,
                )}
              </p>
              <p className="mt-1 text-sm text-slate-500">This week</p>
            </article>
            <article className="rounded-xl bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-600">
                Most productive day
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                {formatFocusTime(summary.mostProductiveDay?.totalSeconds ?? 0)}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {summary.mostProductiveDay
                  ? formatDayName(
                      summary.mostProductiveDay.date,
                      "long",
                    )
                  : "No completed work yet"}
              </p>
            </article>
          </div>

          <div className="mt-6">
            <h3 className="mb-3 font-semibold text-slate-800">
              Work time by day
            </h3>
            <div className="grid grid-cols-[2.25rem_1fr] gap-3">
              <div
                aria-hidden="true"
                className="flex h-36 flex-col justify-between pb-5 text-right text-xs text-slate-500"
              >
                {chartTicks.map((tick) => (
                  <span key={tick}>{tick} hrs</span>
                ))}
              </div>
              <div className="relative">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 flex h-36 flex-col justify-between"
                >
                  {chartTicks.map((tick) => (
                    <span
                      key={tick}
                      className="weekly-work-gridline border-t border-slate-200"
                    />
                  ))}
                </div>
                <div
                  role="group"
                  aria-label="Weekly work time bar chart"
                  className="relative grid h-36 grid-cols-7 gap-1 sm:gap-3"
                >
                  {summary.days.map((day) => {
                    const selected = day.date === selectedDate;
                    const barHeight = Math.min(
                      100,
                      (day.totalSeconds / (chartMaximumHours * 3600)) * 100,
                    );

                    return (
                      <button
                        key={day.date}
                        type="button"
                        aria-pressed={selected}
                        aria-label={`${formatDate(day.date)}: ${formatFocusTime(day.totalSeconds)} worked`}
                        onClick={() => setSelectedDateOverride(day.date)}
                        className={`group flex min-w-0 flex-col items-center justify-end rounded-t-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 ${
                          selected ? "bg-violet-50/70" : "hover:bg-slate-50"
                        }`}
                      >
                        <span className="mb-1 whitespace-nowrap text-[10px] font-medium text-slate-600 sm:text-xs">
                          {formatFocusTime(day.totalSeconds)}
                        </span>
                        <span
                          className={`weekly-work-bar w-5 rounded-t-md bg-violet-500 transition-[height] duration-300 sm:w-8 ${
                            selected ? "bg-violet-700" : "group-hover:bg-violet-600"
                          }`}
                          style={{
                            height: `${barHeight}%`,
                            minHeight: day.totalSeconds > 0 ? "4px" : "0",
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
                <div
                  aria-hidden="true"
                  className="mt-2 grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-600 sm:gap-3"
                >
                  {summary.days.map((day) => (
                    <span key={day.date}>
                      {formatDayName(day.date)}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-7">
            <h3 className="mb-3 font-semibold text-slate-800">
              Task completions by day
            </h3>
            <div className="grid grid-cols-7 gap-1 sm:gap-3">
              {summary.days.map((day) => {
                const selected = day.date === selectedDate;
                const barHeight =
                  (day.completionCount / chartMaximumCompletions) * 100;

                return (
                  <button
                    key={day.date}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`${formatDate(day.date)}: ${day.completionCount} ${day.completionCount === 1 ? "task" : "tasks"} completed`}
                    onClick={() => setSelectedDateOverride(day.date)}
                    className={`flex min-w-0 flex-col items-center rounded-t-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                      selected ? "bg-emerald-50" : "hover:bg-slate-50"
                    }`}
                  >
                    <span className="mb-1 text-xs font-medium text-slate-600">
                      {day.completionCount}
                    </span>
                    <span className="flex h-24 w-full items-end justify-center rounded-t-md bg-slate-100">
                      <span
                        className={`w-5 rounded-t-md bg-emerald-500 transition-[height] duration-300 sm:w-8 ${
                          selected ? "bg-emerald-700" : "group-hover:bg-emerald-600"
                        }`}
                        style={{
                          height: `${barHeight}%`,
                          minHeight: day.completionCount > 0 ? "4px" : "0",
                        }}
                      />
                    </span>
                    <span className="mt-2 text-xs font-medium text-slate-600">
                      {formatDayName(day.date)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedDay && (
            <section
              aria-labelledby="weekly-work-day-heading"
              className="mt-6 border-t border-slate-100 pt-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3
                  id="weekly-work-day-heading"
                  className="font-semibold text-slate-900"
                >
                  {formatDate(selectedDay.date)}
                </h3>
                <p className="text-sm font-semibold text-violet-700">
                  {formatFocusTime(selectedDay.totalSeconds)} completed
                </p>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {selectedDay.completionCount}{" "}
                {selectedDay.completionCount === 1 ? "task" : "tasks"} completed
              </p>
              {completedSelectedSessions.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No completed sessions with recorded time for this day.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {timerSessions.length > 0 && (
                    <ul className="space-y-2">
                      {timerSessions.map((session) => (
                        <li
                          key={session.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-800">
                              {formatClockTime(session.startedAt, timeZone)}
                              {session.endedAt &&
                                ` – ${formatClockTime(session.endedAt, timeZone)}`}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              Timer tracked
                            </p>
                          </div>
                          <span className="shrink-0 rounded-lg bg-blue-100 px-3 py-1.5 text-sm font-semibold text-blue-800">
                            {formatFocusTime(session.elapsedSeconds)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {manualSessions.length > 0 && (
                    <details className="rounded-xl border border-slate-200 bg-slate-50">
                      <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3">
                        <div>
                          <p className="font-medium text-slate-800">
                            Manual focus blocks
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {manualSessions.length}{" "}
                            {manualSessions.length === 1 ? "block" : "blocks"}{" "}
                            · {formatFocusTime(manualFocusSeconds)}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-lg bg-violet-100 px-3 py-1.5 text-xs font-semibold text-violet-800">
                          Manually Recorded
                        </span>
                      </summary>
                      <ul className="space-y-2 border-t border-slate-200 px-4 py-3">
                        {manualSessions.map((session, index) => (
                          <li
                            key={session.id}
                            className="flex items-center justify-between gap-3 text-sm"
                          >
                            <span className="text-slate-600">
                              Block {index + 1}
                            </span>
                            <span className="font-semibold text-slate-800">
                              {formatFocusTime(session.elapsedSeconds)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              )}
            </section>
          )}

          <p className="mt-4 text-xs text-slate-500">
            Focus totals include completed sessions only. Timer sessions use
            their local start date; manual sessions use their recorded date.
            Task completions are grouped by their event time in {timeZone}.
          </p>
        </>
      )}
    </section>
  );
}
