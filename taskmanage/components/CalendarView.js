"use client";

import { useEffect, useMemo, useState } from "react";
import { formatCalendarDateKey, getMonthCalendarDates } from "@/lib/calendar-utils";
import { getLocalDateKey } from "@/lib/weekly-work";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const taskStyles = {
  PENDING: "bg-blue-50 text-blue-800",
  IN_PROGRESS: "bg-amber-50 text-amber-800",
  COMPLETED: "bg-emerald-50 text-emerald-800 line-through",
};

function getTaskCountLabel(count) {
  return `${count} ${count === 1 ? "task" : "tasks"}`;
}

export default function CalendarView({
  tasks,
  isLoading,
  loadError,
  onRetry,
  timeZone,
}) {
  const [now, setNow] = useState(() => new Date());
  const [visibleMonthOverride, setVisibleMonthOverride] = useState("");

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const todayKey = getLocalDateKey(now, timeZone);
  const currentMonthKey = todayKey.slice(0, 7);
  const visibleMonthKey = visibleMonthOverride || currentMonthKey;
  const [year, monthNumber] = visibleMonthKey.split("-").map(Number);
  const month = monthNumber - 1;
  const monthDate = new Date(Date.UTC(year, month, 1, 12));
  const monthLabel = new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(monthDate);
  const dates = useMemo(
    () => getMonthCalendarDates(year, month),
    [year, month],
  );
  const tasksByDate = useMemo(() => {
    const groupedTasks = new Map();

    for (const task of tasks) {
      if (!task.dueDate) {
        continue;
      }

      const tasksForDate = groupedTasks.get(task.dueDate) ?? [];
      tasksForDate.push(task);
      groupedTasks.set(task.dueDate, tasksForDate);
    }

    return groupedTasks;
  }, [tasks]);
  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}-`;
  const tasksThisMonth = tasks.filter((task) => task.dueDate?.startsWith(monthPrefix));

  function changeMonth(offset) {
    const currentMonth = new Date(`${visibleMonthKey}-01T12:00:00.000Z`);
    const nextMonth = new Date(
      Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth() + offset, 1, 12),
    );
    setVisibleMonthOverride(
      `${nextMonth.getUTCFullYear()}-${String(nextMonth.getUTCMonth() + 1).padStart(2, "0")}`,
    );
  }

  function showCurrentMonth() {
    setVisibleMonthOverride("");
  }

  return (
    <section aria-labelledby="calendar-month-heading" className="mt-8">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="calendar-month-heading"
            className="text-xl font-semibold text-slate-900"
          >
            {monthLabel}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {getTaskCountLabel(tasksThisMonth.length)} with due dates this month
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            aria-label="Previous month"
            className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button
            type="button"
            onClick={showCurrentMonth}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => changeMonth(1)}
            aria-label="Next month"
            className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>
      </div>

      {isLoading ? (
        <p role="status" className="mt-4 rounded-xl border border-slate-200 bg-card p-6 text-center text-sm text-slate-600">
          Loading calendar tasks...
        </p>
      ) : loadError ? (
        <div className="mt-4 rounded-xl border border-red-200 bg-card p-6 text-center">
          <p role="alert" className="text-sm text-red-700">{loadError}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-card shadow-sm">
            <div className="min-w-[700px]">
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
                {weekdays.map((weekday) => (
                  <div
                    key={weekday}
                    className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    {weekday}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {dates.map((date) => {
                  const dateKey = formatCalendarDateKey(date);
                  const isCurrentMonth = dateKey.startsWith(monthPrefix);
                  const isToday = dateKey === todayKey;
                  const dayTasks = tasksByDate.get(dateKey) ?? [];
                  const spokenDate = new Intl.DateTimeFormat(undefined, {
                    timeZone: "UTC",
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  }).format(date);

                  return (
                    <div
                      key={dateKey}
                      aria-label={`${spokenDate}, ${getTaskCountLabel(dayTasks.length)}`}
                      className={`min-h-28 border-b border-r border-slate-200 p-2 ${
                        isCurrentMonth ? "bg-card" : "bg-slate-50"
                      }`}
                    >
                      <time
                        dateTime={dateKey}
                        className={`inline-flex size-7 items-center justify-center rounded-full text-sm ${
                          isToday
                            ? "bg-blue-600 font-semibold text-white"
                            : isCurrentMonth
                              ? "text-slate-700"
                              : "text-slate-400"
                        }`}
                      >
                        {date.getUTCDate()}
                      </time>
                      <div className="mt-1 space-y-1">
                        {dayTasks.slice(0, 3).map((task) => (
                          <div
                            key={task.id}
                            title={`${task.title} · ${task.status.replace("_", " ").toLowerCase()}`}
                            className={`truncate rounded px-1.5 py-1 text-xs font-medium ${taskStyles[task.status]}`}
                          >
                            {task.title}
                          </div>
                        ))}
                        {dayTasks.length > 3 && (
                          <p className="px-1 text-xs font-medium text-slate-500">
                            +{dayTasks.length - 3} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Tasks without a due date aren’t shown on the calendar.
          </p>
        </>
      )}
    </section>
  );
}
