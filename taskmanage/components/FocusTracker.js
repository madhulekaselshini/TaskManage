"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getFocusDayRange,
  MAX_FOCUS_DURATION_MINUTES,
  MIN_FOCUS_DURATION_MINUTES,
} from "@/lib/focus-tracker";
import { requestFocusNotificationPermission } from "@/lib/focus-alert-client";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

const presetDurations = [
  { minutes: 30, label: "30 minutes" },
  { minutes: 50, label: "50 minutes" },
  { minutes: 60, label: "1 hour" },
];
function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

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

function formatManualDuration(minutes) {
  return `${minutes} ${minutes === 1 ? "min" : "mins"}`;
}

function formatClockTime(value, timeZone) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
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

export default function FocusTracker({
  timeZone = DEFAULT_TIME_ZONE,
  onSessionsChanged,
  onActiveSessionChange,
  onSessionCompleted,
  externalReloadKey = 0,
}) {
  const [tracker, setTracker] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isChoosingDuration, setIsChoosingDuration] = useState(true);
  const [isCustomDuration, setIsCustomDuration] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState(null);
  const [customDuration, setCustomDuration] = useState("");
  const [updatingSessionIds, setUpdatingSessionIds] = useState([]);
  const [selectedDate, setSelectedDate] = useState(
    () => getFocusDayRange(new Date(), timeZone).dateKey,
  );
  const previousTodayDate = useRef(selectedDate);
  const [addingManualBlockIds, setAddingManualBlockIds] = useState([]);
  const autoEndRequested = useRef(false);
  const nextManualDraftId = useRef(1);
  const hasLoadedOnce = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const isInitialLoad = !hasLoadedOnce.current;

    async function loadTracker() {
      if (isInitialLoad) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
        setRefreshError("");
      }

      try {
        const data = await requestJson(
          `/api/focus?date=${encodeURIComponent(selectedDate)}`,
          {
            signal: controller.signal,
          },
        );
        if (!Array.isArray(data.sessions)) {
          throw new Error("The server returned an invalid focus session list.");
        }

        const localNow = Date.now();
        const nextOffsetMs = data.serverNow
          ? Date.parse(data.serverNow) - localNow
          : 0;
        setServerClockOffsetMs(
          Number.isFinite(nextOffsetMs) ? nextOffsetMs : 0,
        );
        setTracker(data);
        setLoadError("");
        setRefreshError("");
        onActiveSessionChange?.(
          data.activeSession ?? null,
          Number.isFinite(nextOffsetMs) ? nextOffsetMs : 0,
        );
        if (data.justFinishedSession) {
          onSessionCompleted?.(data.justFinishedSession);
        }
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
        setNow(localNow);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        const message =
          error instanceof Error
            ? error.message
            : "Could not load the Focus Tracker.";
        if (isInitialLoad) {
          setLoadError(message);
        } else {
          setRefreshError(message);
        }
      } finally {
        if (!controller.signal.aborted) {
          hasLoadedOnce.current = true;
          if (isInitialLoad) {
            setIsLoading(false);
          } else {
            setIsRefreshing(false);
          }
        }
      }
    }

    loadTracker();
    return () => controller.abort();
  }, [
    reloadKey,
    externalReloadKey,
    selectedDate,
    onActiveSessionChange,
    onSessionCompleted,
  ]);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const activeSession = tracker?.activeSession ?? null;
  const todaySessions = useMemo(() => tracker?.sessions ?? [], [tracker?.sessions]);
  const manualSessions = useMemo(
    () => todaySessions.filter((session) => session.source === "MANUAL"),
    [todaySessions],
  );
  const timerSessions = useMemo(
    () => todaySessions.filter((session) => session.source === "TIMER"),
    [todaySessions],
  );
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
  const alignedNow = now + serverClockOffsetMs;
  const remainingSeconds = getRemainingSeconds(activeSession, alignedNow);
  const todayDate = getFocusDayRange(new Date(alignedNow), timeZone).dateKey;

  useEffect(() => {
    if (selectedDate === previousTodayDate.current) {
      setSelectedDate(todayDate);
    }
    previousTodayDate.current = todayDate;
  }, [selectedDate, todayDate]);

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
        const nextOffsetMs = result?.serverNow
          ? Date.parse(result.serverNow) - Date.now()
          : serverClockOffsetMs;
        if (Number.isFinite(nextOffsetMs)) {
          setServerClockOffsetMs(nextOffsetMs);
        }
        if (payload.action === "end") {
          onActiveSessionChange?.(null, nextOffsetMs);
          if (result?.ended && result?.session) {
            onSessionCompleted?.(result.session);
          }
        } else if (result?.session) {
          onActiveSessionChange?.(
            result.session.status === "FINISHED" ? null : result.session,
            nextOffsetMs,
          );
        }
        setTracker((current) => {
          if (!current) {
            return current;
          }

          if (payload.action === "set-preference") {
            return {
              ...current,
              preferredFocusDurationMinutes:
                result.preferredFocusDurationMinutes,
            };
          }

          if (!result?.session) {
            return current;
          }

          const session = result.session;
          const sessionDate =
            session.source === "MANUAL"
              ? session.manualDate
              : getLocalDateKey(session.startedAt, timeZone);
          let sessions = current.sessions;
          if (sessionDate === selectedDate) {
            const existingIndex = sessions.findIndex(
              (item) => item.id === session.id,
            );
            sessions =
              existingIndex === -1
                ? [...sessions, session]
                : sessions.map((item) =>
                    item.id === session.id ? session : item,
                  );
            sessions.sort(
              (first, second) =>
                new Date(first.startedAt).getTime() -
                new Date(second.startedAt).getTime(),
            );
          }

          return {
            ...current,
            activeSession:
              session.status === "FINISHED" || payload.action === "end"
                ? null
                : session,
            sessions,
          };
        });
        setReloadKey((current) => current + 1);
        if (payload.action !== "set-preference") {
          onSessionsChanged?.();
        }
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
    [
      onActiveSessionChange,
      onSessionCompleted,
      onSessionsChanged,
      serverClockOffsetMs,
      selectedDate,
      timeZone,
    ],
  );

  useEffect(() => {
    if (onActiveSessionChange) {
      return;
    }
    if (!activeSession || activeSession.status !== "RUNNING") {
      autoEndRequested.current = false;
      return;
    }
    const targetMs = activeSession.expectedCompletionAt
      ? Date.parse(activeSession.expectedCompletionAt) + 300
      : null;
    const isReadyToEnd = targetMs
      ? alignedNow >= targetMs
      : remainingSeconds <= 0;
    if (!isReadyToEnd || isSaving || autoEndRequested.current) {
      return;
    }

    autoEndRequested.current = true;
    submitAction({ action: "end" }).then((result) => {
      if (!result) {
        setReloadKey((current) => current + 1);
      }
    });
  }, [
    activeSession,
    alignedNow,
    isSaving,
    onActiveSessionChange,
    remainingSeconds,
    submitAction,
  ]);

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

    requestFocusNotificationPermission().catch(() => {});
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
      onSessionsChanged?.();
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

  async function addManualBlock(draftId) {
    setAddingManualBlockIds((current) => [...current, draftId]);
    try {
      await submitAction({
        action: "add-manual-block",
        date: selectedDate,
      });
    } finally {
      setAddingManualBlockIds((current) =>
        current.filter((id) => id !== draftId),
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
        <div role="status" className="rounded-2xl border border-slate-200 bg-card p-8 text-center text-slate-600 shadow-sm">
          Loading your Focus Tracker...
        </div>
      ) : loadError && !tracker && !isRefreshing ? (
        <div className="rounded-2xl border border-red-200 bg-card p-6 text-center shadow-sm">
          <p role="alert" className="text-sm text-red-700">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoadError("");
              setReloadKey((current) => current + 1);
            }}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          {isRefreshing && (
            <p role="status" className="text-xs text-slate-500">
              Updating Focus Tracker…
            </p>
          )}
          {refreshError && (
            <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              Could not refresh Focus Tracker: {refreshError}
            </p>
          )}
          {activeSession ? (
            <section className="rounded-2xl border border-blue-200 bg-card p-6 text-center shadow-sm sm:p-10">
              <p className="text-sm font-bold tracking-[0.18em] text-blue-700">
                FOCUS SESSION
              </p>
              <p className="mt-2 text-sm text-slate-500">
                {activeSession.status === "PAUSED" ? "Paused" : "Time remaining"}
              </p>
              <p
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
                  className="rounded-lg border border-slate-300 bg-card px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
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
            <section className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm sm:p-7">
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
                        : "border-slate-200 bg-card text-slate-700 hover:border-blue-300 hover:bg-slate-50"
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
                      : "border-slate-200 bg-card text-slate-700 hover:border-blue-300 hover:bg-slate-50"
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
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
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
                    className="rounded-lg border border-slate-300 bg-card px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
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
            <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-7">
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
                  onClick={() => {
                    requestFocusNotificationPermission().catch(() => {});
                    submitAction({
                      action: "start",
                      durationMinutes: tracker.preferredFocusDurationMinutes,
                    });
                  }}
                  className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {isSaving ? "Starting..." : "Start focus session"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsChoosingDuration(true)}
                  className="rounded-lg border border-slate-300 bg-card px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Change duration
                </button>
              </div>
            </section>
          )}

          <section aria-labelledby="daily-focus-report-heading">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2
                  id="daily-focus-report-heading"
                  className="text-lg font-semibold text-slate-900"
                >
                  Your daily focus report
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedDate} · {timeZone}
                </p>
              </div>
              <label className="text-xs font-medium text-slate-600">
                Report date
                <input
                  type="date"
                  value={selectedDate}
                  max={todayDate}
                  onChange={(event) => {
                    if (!event.target.value) {
                      return;
                    }

                    setSelectedDate(event.target.value);
                    setActionError("");
                  }}
                  className="ml-2 rounded-lg border border-slate-300 bg-card px-2.5 py-2 text-sm text-slate-900"
                />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <article className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm">
                <p className="text-sm font-medium text-slate-500">
                  Completed focus time
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                  {formatFocusTime(completedFocusSeconds)}
                </p>
                <p className="mt-1 text-sm text-slate-500">Total focused time</p>
              </article>
              <article className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm">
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
            className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm sm:p-6"
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2
                  id="today-focus-sessions-heading"
                  className="text-lg font-semibold text-slate-900"
                >
                  {selectedDate === todayDate
                    ? "Today's focus sessions"
                    : `Focus sessions for ${selectedDate}`}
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

            <section
              aria-labelledby="manual-focus-blocks-heading"
              className="mt-6 border-t border-slate-100 pt-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3
                    id="manual-focus-blocks-heading"
                    className="font-semibold text-slate-900"
                  >
                    Manually recorded focus blocks
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {tracker.preferredFocusDurationMinutes
                      ? `Each logged block adds ${formatManualDuration(tracker.preferredFocusDurationMinutes)} to your total.`
                      : "Choose your preferred focus duration above to add manual blocks."}
                  </p>
                </div>
                {tracker.preferredFocusDurationMinutes && (
                  <button
                    type="button"
                    onClick={() => addManualBlock(nextManualDraftId.current++)}
                    aria-label={`Log ${formatManualDuration(tracker.preferredFocusDurationMinutes)} focus block`}
                    className="inline-flex items-center gap-2 rounded-lg border border-violet-200 bg-accent-violet-soft px-3 py-2 text-sm font-semibold text-accent-violet-text transition hover:bg-violet-100"
                  >
                    <span aria-hidden="true" className="text-xl leading-none">
                      +
                    </span>
                    Log focus block
                  </button>
                )}
              </div>

              {tracker.preferredFocusDurationMinutes && (
                <ul className="focus-session-list mt-3 divide-y divide-slate-100">
                  {manualSessions.map((session) => {
                    const isUpdating = updatingSessionIds.includes(session.id);
                    const minutes = Math.floor(session.elapsedSeconds / 60);

                    return (
                      <li
                        key={session.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <label className="flex items-center gap-3 text-sm font-medium text-slate-800">
                          <input
                            type="checkbox"
                            checked={session.isCompleted}
                            disabled={isUpdating}
                            onChange={(event) =>
                              updateCompletion(session, event.target.checked)
                            }
                            className="size-5 accent-emerald-600 disabled:cursor-not-allowed"
                            aria-label={`Include ${formatManualDuration(minutes)} of manually recorded focus time`}
                          />
                          <span className="font-semibold">
                            {formatManualDuration(minutes)}
                          </span>
                          <span className="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-800">
                            Manually Recorded
                          </span>
                        </label>
                        <span className="text-xs font-medium text-slate-500">
                          {isUpdating
                            ? "Saving..."
                            : session.isCompleted
                              ? "Included in total"
                              : "Not included"}
                        </span>
                      </li>
                    );
                  })}
                  {addingManualBlockIds.map((blockId) => (
                    <li
                      key={`manual-pending-${blockId}`}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <span className="text-sm font-medium text-slate-800">
                        {formatManualDuration(
                          tracker.preferredFocusDurationMinutes,
                        )} manually recorded
                      </span>
                      <span role="status" className="text-xs text-slate-500">
                        Logging...
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              aria-labelledby="timer-focus-sessions-heading"
              className="mt-6 border-t border-slate-100 pt-5"
            >
              <h3
                id="timer-focus-sessions-heading"
                className="font-semibold text-slate-900"
              >
                Timer tracked sessions
              </h3>
              {timerSessions.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No timer sessions for this date.
                </p>
              ) : (
                <ul className="focus-session-list mt-2 divide-y divide-slate-100">
                  {timerSessions.map((session) => {
                    const canComplete = session.status === "FINISHED";
                    const isUpdating = updatingSessionIds.includes(session.id);
                    const endLabel = session.endedAt
                      ? formatClockTime(session.endedAt, timeZone)
                      : session.status === "PAUSED"
                        ? "Paused"
                        : "In progress";

                    return (
                      <li
                        key={session.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-4"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800">
                            {formatClockTime(session.startedAt, timeZone)} – {endLabel}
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
                            aria-label={`Mark focus session starting at ${formatClockTime(session.startedAt, timeZone)} as completed`}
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
          </section>
        </>
      )}
    </div>
  );
}
