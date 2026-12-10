"use client";

import { useEffect, useMemo, useState } from "react";
import { calculateTaskStreaks } from "@/lib/task-streaks";

function getGreeting(date, timeZone) {
  const hour = Number(
    new Intl.DateTimeFormat("en", {
      timeZone,
      hour: "numeric",
      hourCycle: "h23",
    }).format(date),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function getFocusRemainingSeconds(session, now, serverOffsetMs) {
  if (!session) return 0;
  if (session.status === "RUNNING" && session.expectedCompletionAt) {
    return Math.max(
      0,
      Math.ceil(
        (Date.parse(session.expectedCompletionAt) - (now + serverOffsetMs)) / 1000,
      ),
    );
  }
  const activeElapsed =
    session.status === "RUNNING" && session.activeSegmentStartedAt
      ? Math.floor((now - Date.parse(session.activeSegmentStartedAt)) / 1000)
      : 0;
  return Math.max(
    0,
    session.plannedDurationMinutes * 60 - session.elapsedSeconds - activeElapsed,
  );
}

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function CompletionRing({ completed, due, isLoading }) {
  const progress = due === 0 ? 0 : Math.min(1, completed / due);
  const circumference = 2 * Math.PI * 34;
  return (
    <div className="flex items-center gap-4">
      <div
        role="progressbar"
        aria-label="Today's task completion"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        aria-valuetext={`${completed} of ${due} tasks due today completed`}
        className="relative size-[5.25rem] shrink-0"
      >
        <svg aria-hidden="true" viewBox="0 0 80 80" className="size-full -rotate-90">
          <circle cx="40" cy="40" r="34" fill="none" stroke="var(--bg-muted)" strokeWidth="7" />
          <circle
            cx="40"
            cy="40"
            r="34"
            fill="none"
            stroke="var(--accent-green)"
            strokeLinecap="round"
            strokeWidth="7"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
            className="transition-[stroke-dashoffset] duration-500"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold tabular-nums text-primary">
          {isLoading ? "…" : due === 0 ? "—" : `${Math.round(progress * 100)}%`}
        </span>
      </div>
      <div>
        <h2 className="text-sm font-semibold text-secondary">Today&apos;s progress</h2>
        <p className="mt-1 text-2xl font-bold tabular-nums text-primary">
          {isLoading ? "…" : <>{completed}<span className="px-1 text-muted">/</span>{due}</>}
        </p>
        <p className="text-xs text-muted">{isLoading ? "Loading today's progress" : "tasks completed / due today"}</p>
      </div>
    </div>
  );
}

export default function TodayCockpit({
  userName,
  tasks,
  today,
  timeZone,
  activeFocusSession,
  focusClockOffsetMs,
  initialNow,
  isLoading,
  isFocusInfoLoaded,
}) {
  const [now, setNow] = useState(() => Date.parse(initialNow));
  const [streakNow, setStreakNow] = useState(() => new Date(initialNow));
  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);
  useEffect(() => {
    const intervalId = window.setInterval(() => setStreakNow(new Date()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const { currentStreak } = useMemo(
    () => calculateTaskStreaks(tasks, streakNow, timeZone),
    [streakNow, tasks, timeZone],
  );
  const dueToday = tasks.filter((task) => !task.archived && task.dueDate === today);
  const completedToday = dueToday.filter((task) => task.status === "COMPLETED").length;
  const remainingSeconds = getFocusRemainingSeconds(
    activeFocusSession,
    now,
    focusClockOffsetMs,
  );
  const greeting = getGreeting(new Date(now), timeZone);

  return (
    <section aria-label="Today's overview" className="mt-2">
      <div className="mb-5">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-blue">Your day</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-primary sm:text-4xl">
          {greeting}{userName ? `, ${userName}` : ""}
        </h1>
        <p className="mt-2 text-secondary">A clear plan starts with one focused step.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-subtle bg-card p-4 sm:col-span-2">
          <CompletionRing completed={completedToday} due={dueToday.length} isLoading={isLoading} />
        </div>
        <div className="flex items-center gap-4 rounded-xl border border-subtle bg-card p-4">
          <span aria-hidden="true" className="text-3xl">🔥</span>
          <div>
            <h2 className="text-sm font-semibold text-secondary">Current streak</h2>
            <p className="mt-1 text-2xl font-bold text-primary">
              {isLoading ? "…" : <>{currentStreak} <span className="text-sm font-medium text-muted">{currentStreak === 1 ? "day" : "days"}</span></>}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-xl border border-subtle bg-card p-4 sm:col-span-3">
          <div>
            <h2 className="text-sm font-semibold text-secondary">Focus timer</h2>
            {!isFocusInfoLoaded ? (
              <p role="status" className="mt-1 text-sm text-muted">Checking current session…</p>
            ) : activeFocusSession ? (
              <p className="mt-1 text-sm text-primary">
                {activeFocusSession.status === "RUNNING" ? "In progress" : "Paused"}
                <span className="mx-2 text-muted">·</span>
                <span className="font-semibold tabular-nums">{formatCountdown(remainingSeconds)}</span>
                {activeFocusSession.status === "RUNNING" ? " remaining" : " left"}
              </p>
            ) : (
              <p className="mt-1 text-sm text-muted">No active focus session</p>
            )}
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${activeFocusSession?.status === "RUNNING" ? "bg-green-100 text-green-800" : "bg-muted-surface text-secondary"}`}>
            {!isFocusInfoLoaded ? "Checking" : activeFocusSession?.status === "RUNNING" ? "Running" : activeFocusSession?.status === "PAUSED" ? "Paused" : "Ready"}
          </span>
        </div>
      </div>
    </section>
  );
}
