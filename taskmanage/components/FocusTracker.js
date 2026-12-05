"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MAX_FOCUS_DURATION_MINUTES,
  MIN_FOCUS_DURATION_MINUTES,
} from "@/lib/focus-tracker";

const presetDurations = [
  { minutes: 30, label: "30 minutes" },
  { minutes: 50, label: "50 minutes" },
  { minutes: 60, label: "1 hour" },
];
const focusTimeZone = "Asia/Kolkata";

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function formatFocusTime(seconds) {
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

function formatClockTime(value) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: focusTimeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function getRemainingSeconds(session, now) {
  if (!session) {
    return 0;
  }

  const currentSegmentSeconds =
    session.status === "RUNNING" && session.activeSegmentStartedAt
      ? Math.max(
          0,
          Math.floor(
            (now - new Date(session.activeSegmentStartedAt).getTime()) / 1000,
          ),
        )
      : 0;

  return Math.max(
    0,
    session.plannedDurationMinutes * 60 -
      session.elapsedSeconds -
      currentSegmentSeconds,
  );
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, { cache: "no-store", ...options });
  let data;

  try {
    data = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("The server returned an invalid Focus Tracker response.");
    }

    throw error;
  }

  if (!response.ok) {
    throw new Error(data?.error || "The Focus Tracker request failed.");
  }

  return data;
}

export default function FocusTracker() {
  const [tracker, setTracker] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [isSaving, setIsSaving] = useState(false);
  const [isChoosingDuration, setIsChoosingDuration] = useState(true);
  const [isCustomDuration, setIsCustomDuration] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState(null);
  const [customDuration, setCustomDuration] = useState("");
  const [updatingSessionIds, setUpdatingSessionIds] = useState([]);
  const autoEndRequested = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadTracker() {
      setIsLoading(true);
      setLoadError("");

      try {
        const data = await requestJson("/api/focus", {
          signal: controller.signal,
        });
        if (!Array.isArray(data.sessions)) {
          throw new Error("The server returned an invalid focus session list.");
        }

        setTracker(data);
        const preference = data.preferredFocusDurationMinutes;
        if (preference) {
          setSelectedDuration(preference);
          setIsCustomDuration(
            !presetDurations.some(({ minutes }) => minutes === preference),
          );
          setCustomDuration(String(preference));
          setIsChoosingDuration(false);
        } else {
          setIsChoosingDuration(true);
        }
        setNow(Date.now());
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        setLoadError(
          error instanceof Error
            ? error.message
            : "Could not load the Focus Tracker.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadTracker();
    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const activeSession = tracker?.activeSession ?? null;
  const todaySessions = useMemo(() => tracker?.sessions ?? [], [tracker?.sessions]);
  const completedSessions = useMemo(
    () => todaySessions.filter((session) => session.isCompleted),
    [todaySessions],
  );
  const completedFocusSeconds = useMemo(
    () =>
      completedSessions.reduce(
        (total, session) => total + session.elapsedSeconds,
        0,
      ),
    [completedSessions],
  );
  const remainingSeconds = getRemainingSeconds(activeSession, now);

  const submitAction = useCallback(
    async (payload) => {
      setIsSaving(true);
      setActionError("");

      try {
        const result = await requestJson("/api/focus", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        setReloadKey((current) => current + 1);
        return result;
      } catch (error) {
        setActionError(
          error instanceof Error
            ? error.message
            : "The Focus Tracker request failed.",
        );
        return null;
      } finally {
        setIsSaving(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!activeSession || activeSession.status !== "RUNNING") {
      autoEndRequested.current = false;
      return;
    }
    if (remainingSeconds > 0 || isSaving || autoEndRequested.current) {
      return;
    }

    autoEndRequested.current = true;
    submitAction({ action: "end" }).then((result) => {
      if (!result) {
        setReloadKey((current) => current + 1);
      }
    });
  }, [activeSession, isSaving, remainingSeconds, submitAction]);

  async function startSession() {
    const durationMinutes = isCustomDuration
      ? Number(customDuration)
      : selectedDuration;

    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < MIN_FOCUS_DURATION_MINUTES ||
      durationMinutes > MAX_FOCUS_DURATION_MINUTES
    ) {
      setActionError(
        `Enter a whole number from ${MIN_FOCUS_DURATION_MINUTES} to ${MAX_FOCUS_DURATION_MINUTES} minutes.`,
      );
      return;
    }

    const result = await submitAction({ action: "start", durationMinutes });
    if (result) {
      setIsChoosingDuration(false);
    }
  }

  async function saveDurationPreference() {
    const durationMinutes = isCustomDuration
      ? Number(customDuration)
      : selectedDuration;

    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < MIN_FOCUS_DURATION_MINUTES ||
      durationMinutes > MAX_FOCUS_DURATION_MINUTES
    ) {
      setActionError(
        `Enter a whole number from ${MIN_FOCUS_DURATION_MINUTES} to ${MAX_FOCUS_DURATION_MINUTES} minutes.`,
      );
      return;
    }

    const result = await submitAction({
      action: "set-preference",
      durationMinutes,
    });
    if (result) {
      setIsChoosingDuration(false);
    }
  }

  async function updateCompletion(session, isCompleted) {
    setUpdatingSessionIds((current) => [...current, session.id]);
    setActionError("");

    try {
      await requestJson(`/api/focus/sessions/${session.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted }),
      });
      setTracker((current) => ({
        ...current,
        sessions: current.sessions.map((item) =>
          item.id === session.id ? { ...item, isCompleted } : item,
        ),
      }));
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Could not update this focus session.",
      );
    } finally {
      setUpdatingSessionIds((current) =>
        current.filter((id) => id !== session.id),
      );
    }
  }

  const durationForSession = isCustomDuration
    ? Number(customDuration)
    : selectedDuration;
  const durationIsValid =
    Number.isInteger(durationForSession) &&
    durationForSession >= MIN_FOCUS_DURATION_MINUTES &&
    durationForSession <= MAX_FOCUS_DURATION_MINUTES;

  return (
    <div className="focus-tracker mt-8 space-y-6">
      {actionError && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {actionError}
        </p>
      )}

      {isLoading ? (
        <div role="status" className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600 shadow-sm">
          Loading your Focus Tracker...
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <p role="alert" className="text-sm text-red-700">{loadError}</p>
          <button
            type="button"
            onClick={() => setReloadKey((current) => current + 1)}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          {activeSession ? (
            <section className="rounded-2xl border border-blue-200 bg-white p-6 text-center shadow-sm sm:p-10">
              <p className="text-sm font-bold tracking-[0.18em] text-blue-700">
                FOCUS SESSION
              </p>
              <p className="mt-2 text-sm text-slate-500">
                {activeSession.status === "PAUSED" ? "Paused" : "Time remaining"}
              </p>
              <p
                aria-live="polite"
                aria-label={`${formatCountdown(remainingSeconds)} remaining`}
                className="mt-3 font-mono text-6xl font-bold tabular-nums tracking-tight text-slate-900 sm:text-7xl"
              >
                {formatCountdown(remainingSeconds)}
              </p>
              <p className="mt-3 text-sm text-slate-500">
                {activeSession.plannedDurationMinutes} minute session
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() =>
                    submitAction({
                      action:
                        activeSession.status === "RUNNING" ? "pause" : "resume",
                    })
                  }
                  className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {activeSession.status === "RUNNING" ? "Pause" : "Resume"}
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => submitAction({ action: "end" })}
                  className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                >
                  End session
                </button>
              </div>
              <p className="mt-4 text-xs text-slate-500">
                Finished sessions are saved below. Check one off to include its
                focused time in your daily report.
              </p>
            </section>
          ) : isChoosingDuration ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <p className="text-sm font-bold tracking-[0.14em] text-blue-700">
                PERSONALIZE YOUR FOCUS
              </p>
              <h2 className="mt-2 text-xl font-semibold text-slate-900">
                How long can you comfortably focus?
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Choose your preferred focus-session duration.
              </p>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {presetDurations.map(({ minutes, label }) => (
                  <button
                    key={minutes}
                    type="button"
                    aria-pressed={!isCustomDuration && selectedDuration === minutes}
                    onClick={() => {
                      setSelectedDuration(minutes);
                      setIsCustomDuration(false);
                    }}
                    className={`rounded-xl border px-4 py-4 text-left text-sm font-semibold transition ${
                      !isCustomDuration && selectedDuration === minutes
                        ? "border-blue-500 bg-blue-50 text-blue-800 ring-2 ring-blue-100"
                        : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-slate-50"
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={isCustomDuration}
                  onClick={() => setIsCustomDuration(true)}
                  className={`rounded-xl border px-4 py-4 text-left text-sm font-semibold transition ${
                    isCustomDuration
                      ? "border-blue-500 bg-blue-50 text-blue-800 ring-2 ring-blue-100"
                      : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-slate-50"
                  }`}
                >
                  Custom duration
                </button>
              </div>

              {isCustomDuration && (
                <label className="mt-5 block max-w-xs text-sm font-medium text-slate-700">
                  Duration in minutes
                  <input
                    type="number"
                    min={MIN_FOCUS_DURATION_MINUTES}
                    max={MAX_FOCUS_DURATION_MINUTES}
                    step="1"
                    value={customDuration}
                    onChange={(event) => setCustomDuration(event.target.value)}
                    placeholder="For example, 75"
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                  <span className="mt-1 block text-xs text-slate-500">
                    Choose between {MIN_FOCUS_DURATION_MINUTES} and{" "}
                    {MAX_FOCUS_DURATION_MINUTES} minutes.
                  </span>
                </label>
              )}

              <div className="mt-6 flex flex-wrap gap-3">
                {tracker.preferredFocusDurationMinutes && (
                  <button
                    type="button"
                    disabled={isSaving || !durationIsValid}
                    onClick={saveDurationPreference}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Save preference
                  </button>
                )}
                <button
                  type="button"
                  disabled={isSaving || !durationIsValid}
                  onClick={startSession}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSaving
                    ? "Starting..."
                    : tracker.preferredFocusDurationMinutes
                      ? "Start focus session"
                      : "Choose duration and start"}
                </button>
                {tracker.preferredFocusDurationMinutes && (
                  <button
                    type="button"
                    onClick={() => setIsChoosingDuration(false)}
                    className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </section>
          ) : (
            <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-7">
              <div>
                <p className="text-sm font-bold tracking-[0.14em] text-blue-700">
                  READY WHEN YOU ARE
                </p>
                <h2 className="mt-2 text-xl font-semibold text-slate-900">
                  Start a focus session
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Your preferred duration is{" "}
                  <span className="font-semibold text-slate-800">
                    {tracker.preferredFocusDurationMinutes} minutes
                  </span>
                  .
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() =>
                    submitAction({
                      action: "start",
                      durationMinutes: tracker.preferredFocusDurationMinutes,
                    })
                  }
                  className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {isSaving ? "Starting..." : "Start focus session"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsChoosingDuration(true)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Change duration
                </button>
              </div>
            </section>
          )}

          <section aria-labelledby="daily-focus-report-heading">
            <div className="mb-3">
              <h2
                id="daily-focus-report-heading"
                className="text-lg font-semibold text-slate-900"
              >
                Your daily focus report
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {tracker.date} · India Standard Time
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm font-medium text-slate-500">
                  Completed focus time
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                  {formatFocusTime(completedFocusSeconds)}
                </p>
                <p className="mt-1 text-sm text-slate-500">Total focused time</p>
              </article>
              <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm font-medium text-slate-500">
                  Sessions completed
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                  {completedSessions.length}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Mark finished sessions below to include them.
                </p>
              </article>
            </div>
          </section>

          <section
            aria-labelledby="today-focus-sessions-heading"
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2
                  id="today-focus-sessions-heading"
                  className="text-lg font-semibold text-slate-900"
                >
                  Today&apos;s focus sessions
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Check off the sessions you completed to update your daily total.
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                {todaySessions.length}{" "}
                {todaySessions.length === 1 ? "session" : "sessions"}
              </span>
            </div>

            {todaySessions.length === 0 ? (
              <p className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                Your focus sessions will appear here.
              </p>
            ) : (
              <ul className="focus-session-list mt-4 divide-y divide-slate-100">
                {todaySessions.map((session) => {
                  const canComplete = session.status === "FINISHED";
                  const isUpdating = updatingSessionIds.includes(session.id);
                  const endLabel = session.endedAt
                    ? formatClockTime(session.endedAt)
                    : session.status === "PAUSED"
                      ? "Paused"
                      : "In progress";

                  return (
                    <li
                      key={session.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-1 last:pb-1"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800">
                          {formatClockTime(session.startedAt)} – {endLabel}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          {session.status === "FINISHED"
                            ? `${formatFocusTime(session.elapsedSeconds)} focused`
                            : `${session.plannedDurationMinutes} minute session`}
                        </p>
                      </div>
                      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={session.isCompleted}
                          disabled={!canComplete || isUpdating}
                          onChange={(event) =>
                            updateCompletion(session, event.target.checked)
                          }
                          className="size-5 accent-emerald-600 disabled:cursor-not-allowed"
                          aria-label={`Mark focus session starting at ${formatClockTime(session.startedAt)} as completed`}
                        />
                        {isUpdating
                          ? "Saving..."
                          : session.isCompleted
                            ? "Completed"
                            : canComplete
                              ? "Mark completed"
                              : session.status === "PAUSED"
                                ? "Paused"
                                : "In progress"}
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
