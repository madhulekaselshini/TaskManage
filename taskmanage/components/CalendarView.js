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

const statusDotStyles = {
  PENDING: "bg-blue-500",
  IN_PROGRESS: "bg-amber-500",
  COMPLETED: "bg-emerald-500",
};

function getTaskCountLabel(count) {
  return `${count} ${count === 1 ? "task" : "tasks"}`;
}

function formatDateLabel(dateKey, options) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    ...options,
  }).format(new Date(`${dateKey}T12:00:00.000Z`));
}

export default function CalendarView({
  tasks,
  isLoading,
  loadError,
  onRetry,
  timeZone,
  busyTaskIds = [],
  onToggleComplete,
  onEditTask,
  onCreateTaskForDate,
}) {
  const [now, setNow] = useState(() => new Date());
  const [visibleMonthOverride, setVisibleMonthOverride] = useState("");
  const [selectedDateKey, setSelectedDateKey] = useState("");

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!selectedDateKey) return undefined;
    const previousFocus = document.activeElement;
    const drawer = document.getElementById("calendar-day-drawer");
    drawer?.querySelector("button")?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setSelectedDateKey("");
      } else if (event.key === "Tab" && drawer) {
        const focusable = [...drawer.querySelectorAll(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)',
        )];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [selectedDateKey]);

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
  const dates = useMemo(() => getMonthCalendarDates(year, month), [year, month]);
  const tasksByDate = useMemo(() => {
    const groupedTasks = new Map();
    for (const task of tasks) {
      if (task.archived || !task.dueDate) continue;
      const tasksForDate = groupedTasks.get(task.dueDate) ?? [];
      tasksForDate.push(task);
      groupedTasks.set(task.dueDate, tasksForDate);
    }
    return groupedTasks;
  }, [tasks]);

  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}-`;
  const tasksThisMonth = tasks.filter((task) => !task.archived && task.dueDate?.startsWith(monthPrefix));
  const selectedTasks = selectedDateKey ? tasksByDate.get(selectedDateKey) ?? [] : [];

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

  function createTaskForSelectedDate() {
    const dateKey = selectedDateKey;
    setSelectedDateKey("");
    onCreateTaskForDate?.(dateKey);
  }

  return (
    <section aria-labelledby="calendar-month-heading" className="mt-8">
      <div className="flex flex-col gap-3 rounded-xl border border-subtle bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="calendar-month-heading" className="text-xl font-semibold text-primary">
            {monthLabel}
          </h2>
          <p className="mt-1 text-sm text-secondary">
            {getTaskCountLabel(tasksThisMonth.length)} with due dates this month
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            aria-label="Previous month"
            className="rounded-lg border border-subtle p-2 text-secondary hover:bg-surface"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button
            type="button"
            onClick={showCurrentMonth}
            className="rounded-lg border border-subtle px-3 py-2 text-sm font-medium text-secondary hover:bg-surface"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => changeMonth(1)}
            aria-label="Next month"
            className="rounded-lg border border-subtle p-2 text-secondary hover:bg-surface"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>
      </div>

      {isLoading ? (
        <p role="status" className="mt-4 rounded-xl border border-subtle bg-card p-6 text-center text-sm text-secondary">
          Loading calendar tasks...
        </p>
      ) : loadError ? (
        <div className="mt-4 rounded-xl border border-red-200 bg-card p-6 text-center">
          <p role="alert" className="text-sm text-red-700">{loadError}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-lg border border-subtle px-3 py-2 text-sm font-medium text-secondary hover:bg-surface"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="mt-4 overflow-hidden rounded-xl border border-subtle bg-card">
            <div className="grid grid-cols-7 border-b border-subtle bg-surface">
              {weekdays.map((weekday) => (
                <div key={weekday} className="px-0.5 py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-muted sm:px-3 sm:text-xs">
                  <span className="sm:hidden">{weekday[0]}</span>
                  <span className="hidden sm:inline">{weekday}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {dates.map((date) => {
                const dateKey = formatCalendarDateKey(date);
                const isCurrentMonth = dateKey.startsWith(monthPrefix);
                const isToday = dateKey === todayKey;
                const dayTasks = tasksByDate.get(dateKey) ?? [];
                const spokenDate = formatDateLabel(dateKey, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                });

                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => setSelectedDateKey(dateKey)}
                    aria-label={`Open ${spokenDate}; ${getTaskCountLabel(dayTasks.length)} due`}
                    aria-current={isToday ? "date" : undefined}
                    className={`group min-w-0 min-h-14 border-b border-r border-subtle p-1.5 text-left transition hover:bg-blue-50 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 sm:min-h-28 sm:p-2 ${
                      isCurrentMonth ? "bg-card" : "bg-surface text-muted"
                    } ${isToday ? "ring-1 ring-inset ring-blue-500" : ""}`}
                  >
                    <span className="flex items-center justify-between gap-0.5">
                      <time
                        dateTime={dateKey}
                        className={`inline-flex size-6 items-center justify-center rounded-full text-xs sm:size-7 sm:text-sm ${
                          isToday
                            ? "bg-accent-blue font-semibold text-white"
                            : isCurrentMonth
                              ? "text-primary"
                              : "text-muted"
                        }`}
                      >
                        {date.getUTCDate()}
                      </time>
                      {dayTasks.length > 0 && (
                        <span className="text-[10px] font-semibold tabular-nums text-secondary sm:hidden">
                          {dayTasks.length}
                        </span>
                      )}
                    </span>

                    <span aria-hidden="true" className="mt-1 flex min-h-2 flex-wrap gap-1 sm:hidden">
                      {dayTasks.slice(0, 5).map((task) => (
                        <span key={task.id} className={`size-1.5 rounded-full ${statusDotStyles[task.status]}`} />
                      ))}
                    </span>

                    <span className="mt-1 hidden space-y-1 sm:block">
                      {dayTasks.slice(0, 2).map((task) => (
                        <span
                          key={task.id}
                          title={`${task.title} · ${task.status.replace("_", " ").toLowerCase()}`}
                          className={`block truncate rounded px-1.5 py-1 text-xs font-medium ${taskStyles[task.status]}`}
                        >
                          {task.title}
                        </span>
                      ))}
                      {dayTasks.length > 2 && (
                        <span className="block px-1 text-xs font-medium text-secondary">
                          +{dayTasks.length - 2} more
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <p className="mt-2 text-xs text-muted">
            Tasks without a due date aren&apos;t shown. Select any date to view and manage its tasks.
          </p>
        </>
      )}

      {selectedDateKey && (
        <div className="fixed inset-0 z-[60]">
          <button
            type="button"
            aria-label="Close day details"
            onClick={() => setSelectedDateKey("")}
            className="absolute inset-0 bg-black/45"
          />
          <aside
            id="calendar-day-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-day-heading"
            className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col border-l border-subtle bg-app shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-subtle bg-card p-5 sm:p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-accent-blue">Day details</p>
                <h2 id="calendar-day-heading" className="mt-1 text-xl font-bold text-primary">
                  {formatDateLabel(selectedDateKey, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </h2>
                <p className="mt-1 text-sm text-secondary">{getTaskCountLabel(selectedTasks.length)}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDateKey("")}
                className="rounded-lg border border-subtle px-3 py-2 text-sm font-medium text-secondary hover:bg-surface"
              >
                Close
              </button>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
              {selectedTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-subtle bg-card px-5 py-10 text-center">
                  <p className="font-semibold text-primary">No tasks due on this date</p>
                  <p className="mt-1 text-sm text-secondary">Create a task with this due date.</p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {selectedTasks.map((task) => {
                    const isBusy = busyTaskIds.includes(task.id);
                    const isCompleted = task.status === "COMPLETED";
                    return (
                      <li key={task.id} className="flex items-start gap-3 rounded-xl border border-subtle bg-card p-4">
                        <input
                          type="checkbox"
                          checked={isCompleted}
                          disabled={isBusy}
                          onChange={() => onToggleComplete?.(task)}
                          aria-label={isCompleted ? `Reopen ${task.title}` : `Complete ${task.title}`}
                          className="mt-0.5 size-5 shrink-0 accent-emerald-600"
                        />
                        <div className="min-w-0 flex-1">
                          <h3 className={`break-words font-semibold ${isCompleted ? "text-muted line-through" : "text-primary"}`}>
                            {task.title}
                          </h3>
                          <p className="mt-1 text-xs text-secondary">
                            {task.status.replace("_", " ").toLowerCase()}
                            {task.priority ? ` · ${task.priority.toLowerCase()} priority` : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setSelectedDateKey("");
                            onEditTask?.(task);
                          }}
                          className="shrink-0 rounded-lg border border-subtle px-3 py-2 text-xs font-semibold text-secondary hover:bg-surface disabled:opacity-60"
                        >
                          Edit
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <footer className="border-t border-subtle bg-card p-5 sm:p-6">
              <button
                type="button"
                onClick={createTaskForSelectedDate}
                className="w-full rounded-lg bg-accent-blue px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                + New task for this date
              </button>
            </footer>
          </aside>
        </div>
      )}
    </section>
  );
}
