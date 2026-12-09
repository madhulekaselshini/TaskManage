"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Sidebar from "./Sidebar";
import ConfirmDialog from "./ConfirmDialog";
import StatCard from "./StatCard";
import TaskList from "./TaskList";
import TaskForm from "./TaskForm";
import CalendarView from "./CalendarView";
import TaskStreakSummary from "./TaskStreakSummary";
import RecentActivity from "./RecentActivity";
import QuoteOfTheDay from "./QuoteOfTheDay";
import FocusTracker from "./FocusTracker";
import FocusNotificationsSetting from "./FocusNotificationsSetting";
import WeeklyWorkInsights from "./WeeklyWorkInsights";
import DeletedHistory from "./DeletedHistory";
import { decodeVapidPublicKey } from "@/lib/push-client";
import {
  getLocalFocusAlertPreference,
  notifyFocusSessionCompleted,
  setLocalFocusAlertPreference,
} from "@/lib/focus-alert-client";
import { buildFocusCompletionNotification } from "@/lib/focus-notifications";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";
import { getLocalDateKey } from "@/lib/weekly-work";

const viewTitles = {
  dashboard: "Dashboard",
  calendar: "Calendar",
  focus: "Focus Tracker",
  dueToday: "Due Today",
  all: "My Tasks",
  PENDING: "Pending Tasks",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed Tasks",
  deleted: "Deleted History",
};

async function readTaskResponse(response, fallbackError = "The task request failed.") {
  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("The server returned an invalid response.");
    }

    throw error;
  }

  if (!response.ok) {
    throw new Error(data?.error || fallbackError);
  }

  return data;
}

function getErrorMessage(error, fallback = "The task request failed.") {
  return error instanceof Error ? error.message : fallback;
}

function CurrentDateTime({ currentTime, timeZone }) {
  const formattedDateTime = new Intl.DateTimeFormat(undefined, {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(currentTime);

  return (
    <time
      dateTime={currentTime.toISOString()}
      aria-label={`Current date and time in ${timeZone}: ${formattedDateTime}`}
      className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-card px-3 py-2 text-xs font-medium text-slate-600 shadow-sm sm:self-auto"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        className="size-4 shrink-0"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      {formattedDateTime}
    </time>
  );
}

export default function Home() {
  const [tasks, setTasks] = useState([]);
  const [deletedTaskCount, setDeletedTaskCount] = useState(0);
  const [activeView, setActiveView] = useState("dashboard");
  const [searchInput, setSearchInput] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [formVersion, setFormVersion] = useState(0);
  const [busyTaskIds, setBusyTaskIds] = useState([]);
  const [pendingDeleteTask, setPendingDeleteTask] = useState(null);
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [activityRefreshKey, setActivityRefreshKey] = useState(0);
  const [focusRefreshKey, setFocusRefreshKey] = useState(0);
  const [focusReloadKey, setFocusReloadKey] = useState(0);
  const [activeFocusSession, setActiveFocusSession] = useState(null);
  const [focusClockOffsetMs, setFocusClockOffsetMs] = useState(0);
  const [focusCompletionNotice, setFocusCompletionNotice] = useState(null);
  const endingFocusSessionIdRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const [undoCompletion, setUndoCompletion] = useState(null);
  const [recentlyCompletedTaskId, setRecentlyCompletedTaskId] = useState(null);
  const [reminderNotice, setReminderNotice] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const isBusyRef = useRef(isBusy);
  const [pushRemindersEnabled, setPushRemindersEnabled] = useState(false);
  const [focusNotificationsEnabled, setFocusNotificationsEnabled] = useState(false);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(true);
  const [isSavingNotifications, setIsSavingNotifications] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [timeZone, setTimeZone] = useState(DEFAULT_TIME_ZONE);
  const [isTimeZoneReady, setIsTimeZoneReady] = useState(false);
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const today = getLocalDateKey(currentTime, timeZone) ?? "";

  useEffect(() => {
    isBusyRef.current = isBusy;
  }, [isBusy]);

  useEffect(() => {
    if (!isCreateTaskOpen) return undefined;
    const previousFocus = document.activeElement;
    const drawer = document.getElementById("create-task-drawer");
    drawer?.querySelector("input, select, textarea, button")?.focus();
    function handleKeyDown(event) {
      if (event.key === "Escape" && !isBusyRef.current) setIsCreateTaskOpen(false);
      if (event.key === "Tab" && drawer) {
        const focusable = [...drawer.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)')];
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
  }, [isCreateTaskOpen]);

  useEffect(() => {
    let isCurrent = true;

    async function loadDeletedTaskCount() {
      try {
        const response = await fetch("/api/tasks/deleted", { cache: "no-store" });
        const data = await readTaskResponse(response, "Could not load Deleted History.");
        if (isCurrent && Array.isArray(data.tasks)) {
          setDeletedTaskCount(data.tasks.length);
        }
      } catch {
        // Keep navigation usable when the deleted task count is unavailable.
      }
    }

    loadDeletedTaskCount();
    const intervalId = window.setInterval(loadDeletedTaskCount, 60_000);
    const refreshOnFocus = () => {
      if (document.visibilityState === "visible") loadDeletedTaskCount();
    };
    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnFocus);
    return () => {
      isCurrent = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnFocus);
    };
  }, []);
  const handleFocusSessionsChanged = useCallback(() => {
    setFocusRefreshKey((current) => current + 1);
  }, []);
  const handleActiveFocusSessionChange = useCallback((session, offsetMs = 0) => {
    setActiveFocusSession(session);
    if (Number.isFinite(offsetMs)) {
      setFocusClockOffsetMs(offsetMs);
    }
  }, []);
  const handleFocusSessionCompleted = useCallback((finishedSession) => {
    if (!finishedSession?.id) {
      return;
    }

    setActiveFocusSession((current) =>
      current?.id === finishedSession.id ? null : current,
    );
    setFocusRefreshKey((current) => current + 1);

    const payload = buildFocusCompletionNotification(finishedSession);
    setFocusCompletionNotice({
      sessionId: finishedSession.id,
      title: payload.title,
      body: payload.body,
    });
    notifyFocusSessionCompleted(finishedSession).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;

    async function initializeTimeZone() {
      const detectedTimeZone =
        Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIME_ZONE;

      try {
        const response = await fetch("/api/user/time-zone", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ timeZone: detectedTimeZone }),
        });
        const data = await readTaskResponse(
          response,
          "Could not save your time zone.",
        );
        if (active) {
          setTimeZone(data.timeZone || detectedTimeZone);
        }
      } catch (error) {
        if (active) {
          setTimeZone(DEFAULT_TIME_ZONE);
          setActionError(
            getErrorMessage(error, "Could not save your time zone. Using UTC."),
          );
        }
      } finally {
        if (active) {
          setIsTimeZoneReady(true);
        }
      }
    }

    initializeTimeZone();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(
      () => setCurrentTime(new Date()),
      15_000,
    );
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!isTimeZoneReady) {
      return undefined;
    }

    const controller = new AbortController();

    async function loadActiveFocusSession() {
      try {
        const response = await fetch("/api/focus", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          return;
        }
        const data = await response.json();
        const offsetMs = data?.serverNow
          ? Date.parse(data.serverNow) - Date.now()
          : 0;
        handleActiveFocusSessionChange(
          data?.activeSession ?? null,
          Number.isFinite(offsetMs) ? offsetMs : 0,
        );
        if (data?.justFinishedSession) {
          handleFocusSessionCompleted(data.justFinishedSession);
        }
      } catch {
        // FocusTracker handles user-visible loading errors on the focus view.
      }
    }

    loadActiveFocusSession();
    return () => controller.abort();
  }, [
    isTimeZoneReady,
    handleActiveFocusSessionChange,
    handleFocusSessionCompleted,
  ]);

  useEffect(() => {
    if (
      !activeFocusSession ||
      activeFocusSession.status !== "RUNNING" ||
      !activeFocusSession.expectedCompletionAt
    ) {
      return undefined;
    }

    const expectedServerMs = Date.parse(activeFocusSession.expectedCompletionAt);
    if (!Number.isFinite(expectedServerMs)) {
      return undefined;
    }

    const targetLocalMs = expectedServerMs - focusClockOffsetMs + 300;
    let cancelled = false;
    let retryTimeoutId = null;

    async function endIfExpired() {
      if (cancelled) {
        return;
      }
      const remainingMs = targetLocalMs - Date.now();
      if (remainingMs > 0) {
        window.clearTimeout(retryTimeoutId);
        retryTimeoutId = window.setTimeout(endIfExpired, remainingMs + 50);
        return;
      }
      if (endingFocusSessionIdRef.current === activeFocusSession.id) {
        return;
      }

      endingFocusSessionIdRef.current = activeFocusSession.id;
      try {
        const response = await fetch("/api/focus", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "end" }),
        });
        if (!response.ok) {
          if (response.status === 409) {
            try {
              const sessionDate = getLocalDateKey(
                activeFocusSession.startedAt,
                timeZone,
              );
              const latestResponse = await fetch(
                `/api/focus?date=${encodeURIComponent(sessionDate)}`,
                { cache: "no-store" },
              );
              if (latestResponse.ok) {
                const latestData = await latestResponse.json();
                const finishedMatch = [
                  latestData?.justFinishedSession,
                  ...(latestData?.sessions ?? []),
                ].find(
                  (item) =>
                    item?.id === activeFocusSession.id &&
                    item.status === "FINISHED" &&
                    item.elapsedSeconds >= item.plannedDurationMinutes * 60,
                );
                if (finishedMatch) {
                  handleFocusSessionCompleted(finishedMatch);
                }
              }
            } catch {
              // Ignore fallback fetch errors.
            }
            setActiveFocusSession((current) =>
              current?.id === activeFocusSession.id ? null : current,
            );
            setFocusReloadKey((current) => current + 1);
          } else {
            endingFocusSessionIdRef.current = null;
          }
          return;
        }

        const data = await response.json();
        if (data?.ended) {
          const completedSession = data.session ?? activeFocusSession;
          handleFocusSessionCompleted(completedSession);
        }
        setActiveFocusSession((current) =>
          current?.id === activeFocusSession.id ? null : current,
        );
        setFocusReloadKey((current) => current + 1);
      } catch {
        endingFocusSessionIdRef.current = null;
      }
    }

    const delayMs = Math.max(0, targetLocalMs - Date.now()) + 50;
    const timeoutId = window.setTimeout(endIfExpired, delayMs);
    const intervalId = window.setInterval(endIfExpired, 15_000);
    let timerWorker = null;
    if (typeof Worker !== "undefined") {
      try {
        timerWorker = new Worker("/focus-timer-worker.js");
        timerWorker.addEventListener("message", (event) => {
          if (event.data?.type === "expired") {
            endIfExpired();
          }
        });
        timerWorker.postMessage({ type: "schedule", targetMs: targetLocalMs });
      } catch {
        timerWorker = null;
      }
    }
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        endIfExpired();
      }
    };
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      window.clearTimeout(retryTimeoutId);
      window.clearInterval(intervalId);
      if (timerWorker) {
        timerWorker.postMessage({ type: "cancel" });
        timerWorker.terminate();
      }
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [
    activeFocusSession,
    focusClockOffsetMs,
    handleFocusSessionCompleted,
    timeZone,
  ]);

  useEffect(() => {
    if (!focusCompletionNotice) {
      return undefined;
    }

    const completionPrefix = "Focus Complete! – ";
    const previousTitle = document.title.replace(
      /^(?:Focus Complete! – )+/,
      "",
    );
    document.title = `${completionPrefix}${previousTitle}`;
    return () => {
      document.title = previousTitle;
    };
  }, [focusCompletionNotice]);

  useEffect(() => {
    if (!undoCompletion) {
      return undefined;
    }

    const timeout = window.setTimeout(() => setUndoCompletion(null), 8000);
    return () => window.clearTimeout(timeout);
  }, [undoCompletion]);

  useEffect(() => {
    if (!recentlyCompletedTaskId) {
      return undefined;
    }

    const timeout = window.setTimeout(
      () => setRecentlyCompletedTaskId(null),
      900,
    );
    return () => window.clearTimeout(timeout);
  }, [recentlyCompletedTaskId]);

  useEffect(() => {
    async function loadNotificationSubscription() {
      try {
        if (!("serviceWorker" in navigator)) {
          setPushRemindersEnabled(false);
          setFocusNotificationsEnabled(
            "Notification" in window &&
              Notification.permission === "granted" &&
              getLocalFocusAlertPreference(),
          );
          return;
        }

        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (!subscription) {
          setPushRemindersEnabled(false);
          setFocusNotificationsEnabled(
            "Notification" in window &&
              Notification.permission === "granted" &&
              getLocalFocusAlertPreference(),
          );
          return;
        }

        const response = await fetch(
          `/api/push-subscriptions?endpoint=${encodeURIComponent(subscription.endpoint)}`,
          { cache: "no-store" },
        );
        const settings = await readTaskResponse(
          response,
          "Could not read browser notification settings.",
        );
        setPushRemindersEnabled(settings.taskRemindersEnabled);
        setFocusNotificationsEnabled(settings.focusNotificationsEnabled);
        setLocalFocusAlertPreference(settings.focusNotificationsEnabled);
      } catch (error) {
        setNotificationError(
          getErrorMessage(error, "Could not read browser notification settings."),
        );
      } finally {
        setIsLoadingNotifications(false);
      }
    }

    loadNotificationSubscription();
  }, []);

  useEffect(() => {
    if (!isTimeZoneReady) {
      return undefined;
    }

    const controller = new AbortController();

    async function loadTasks() {
      setIsLoading(true);
      setLoadError("");

      try {
        const response = await fetch("/api/tasks", {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await readTaskResponse(response);
        if (!Array.isArray(data.tasks)) {
          throw new Error("The server returned an invalid task list.");
        }

        setTasks(data.tasks);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        setLoadError(getErrorMessage(error));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadTasks();
    return () => controller.abort();
  }, [reloadVersion, isTimeZoneReady]);

  const taskCounts = useMemo(
    () => ({
      total: tasks.length,
      pending: tasks.filter((task) => task.status === "PENDING").length,
      inProgress: tasks.filter((task) => task.status === "IN_PROGRESS").length,
      completed: tasks.filter((task) => task.status === "COMPLETED").length,
      dueToday: tasks.filter(
        (task) => task.dueDate === today && task.status !== "COMPLETED",
      ).length,
      deleted: deletedTaskCount,
    }),
    [deletedTaskCount, tasks, today],
  );
  const completionPercent =
    taskCounts.total === 0
      ? 0
      : Math.round((taskCounts.completed / taskCounts.total) * 100);

  const visibleTasks = useMemo(() => {
    const normalizedSearch = searchInput.trim().toLowerCase();

    return tasks.filter((task) => {
      const matchesView =
        activeView === "dashboard" ||
        activeView === "all" ||
        (activeView === "dueToday" &&
          task.dueDate === today &&
          task.status !== "COMPLETED") ||
        task.status === activeView ||
        task.id === recentlyCompletedTaskId;
      const matchesSearch =
        !normalizedSearch ||
        task.title.toLowerCase().includes(normalizedSearch) ||
        task.description.toLowerCase().includes(normalizedSearch);
      const matchesPriority =
        priorityFilter === "ALL" || task.priority === priorityFilter;

      return matchesView && matchesSearch && matchesPriority;
    });
  }, [tasks, activeView, searchInput, priorityFilter, recentlyCompletedTaskId, today]);

  async function addTask(taskDetails) {
    setActionError("");
    setActionNotice("");
    setReminderNotice("");
    setIsBusy(true);

    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(taskDetails),
      });
      const data = await readTaskResponse(response);
      const { task } = data;
      setTasks((currentTasks) => [task, ...currentTasks]);
      setFormVersion((currentVersion) => currentVersion + 1);
      setActivityRefreshKey((currentVersion) => currentVersion + 1);
      setActionNotice("Task created.");
      setReminderNotice(data.reminderWarning || "");
      setIsCreateTaskOpen(false);
      return true;
    } catch (error) {
      setActionError(getErrorMessage(error));
      return false;
    } finally {
      setIsBusy(false);
    }
  }

  async function updateTask(id, changes) {
    setActionError("");
    setActionNotice("");
    setReminderNotice("");
    setBusyTaskIds((current) => current.includes(id) ? current : [...current, id]);

    try {
      const response = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      const data = await readTaskResponse(response);
      const { task } = data;
      setActivityRefreshKey((currentVersion) => currentVersion + 1);
      setTasks((currentTasks) => {
        const updatedTasks = currentTasks
          .filter((currentTask) => currentTask.id !== data.removedNextTaskId)
          .map((currentTask) => currentTask.id === task.id ? task : currentTask);
        if (
          data.nextTask &&
          !updatedTasks.some((currentTask) => currentTask.id === data.nextTask.id)
        ) {
          updatedTasks.unshift(data.nextTask);
        }

        return updatedTasks;
      });
      setActionNotice(
        data.nextTask
          ? "Next occurrence added to your task list."
          : data.removedNextTaskId
            ? "Task reopened; its pending next occurrence was removed."
            : "",
      );
      setReminderNotice(data.reminderWarning || "");
      return data;
    } catch (error) {
      setActionError(getErrorMessage(error));
      return false;
    } finally {
      setBusyTaskIds((current) => current.filter((taskId) => taskId !== id));
    }
  }

  async function toggleTaskCompletion(task) {
    setUndoCompletion(null);
    setRecentlyCompletedTaskId(null);
    const nextStatus =
      task.status === "COMPLETED" ? "PENDING" : "COMPLETED";
    const result = await updateTask(task.id, { status: nextStatus });

    if (result && nextStatus === "COMPLETED") {
      setUndoCompletion({ taskId: task.id, previousStatus: task.status });
      setRecentlyCompletedTaskId(task.id);
    }

    return Boolean(result);
  }

  async function undoTaskCompletion() {
    if (!undoCompletion) {
      return;
    }

    const result = await updateTask(undoCompletion.taskId, {
      status: undoCompletion.previousStatus,
    });
    if (result) {
      setUndoCompletion(null);
      setActionNotice("Completion undone.");
    }
  }

  function requestTaskDelete(id) {
    const task = tasks.find((item) => item.id === id);
    if (task) setPendingDeleteTask(task);
  }

  async function confirmTaskDelete() {
    const task = pendingDeleteTask;
    if (!task) return;

    setActionError("");
    setBusyTaskIds((current) => current.includes(task.id) ? current : [...current, task.id]);

    try {
      const response = await fetch(`/api/tasks/${encodeURIComponent(task.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        await readTaskResponse(response);
      }

      setTasks((currentTasks) => currentTasks.filter((item) => item.id !== task.id));
      setDeletedTaskCount((count) => count + 1);
      setActivityRefreshKey((currentVersion) => currentVersion + 1);
      setPendingDeleteTask(null);
      setActionNotice("Task moved to Deleted History.");
    } catch (error) {
      setActionError(getErrorMessage(error));
      setPendingDeleteTask(null);
    } finally {
      setBusyTaskIds((current) => current.filter((taskId) => taskId !== task.id));
    }
  }

  function restoreDeletedTask(task) {
    setDeletedTaskCount((count) => Math.max(0, count - 1));
    setTasks((currentTasks) =>
      [...currentTasks.filter((currentTask) => currentTask.id !== task.id), task]
        .sort(
          (firstTask, secondTask) =>
            new Date(secondTask.createdAt).getTime() -
            new Date(firstTask.createdAt).getTime(),
        ),
    );
    setActivityRefreshKey((currentVersion) => currentVersion + 1);
  }

  async function updatePushReminders(event) {
    const enabled = event.target.checked;
    setNotificationError("");
    setIsSavingNotifications(true);

    try {
      if (
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        throw new Error("This browser does not support push notifications.");
      }

      if (enabled) {
        const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
        if (!vapidPublicKey) {
          throw new Error("Browser notifications are not configured yet.");
        }

        const permission =
          Notification.permission === "default"
            ? await Notification.requestPermission()
            : Notification.permission;
        if (permission !== "granted") {
          throw new Error("Allow notifications in your browser to enable reminders.");
        }

        await navigator.serviceWorker.register("/sw.js");
        const registration = await navigator.serviceWorker.ready;
        const subscription =
          (await registration.pushManager.getSubscription()) ||
          (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: decodeVapidPublicKey(vapidPublicKey),
          }));
        const response = await fetch("/api/push-subscriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            channel: "tasks",
            subscription: subscription.toJSON(),
          }),
        });
        const settings = await readTaskResponse(
          response,
          "Could not enable browser notifications.",
        );
        setPushRemindersEnabled(settings.taskRemindersEnabled);
        setFocusNotificationsEnabled(settings.focusNotificationsEnabled);
        setLocalFocusAlertPreference(settings.focusNotificationsEnabled);
      } else {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          const response = await fetch("/api/push-subscriptions", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              endpoint: subscription.endpoint,
              channel: "tasks",
            }),
          });
          const result = await readTaskResponse(
            response,
            "Could not disable browser notifications.",
          );
          setPushRemindersEnabled(result.taskRemindersEnabled);
          setFocusNotificationsEnabled(result.focusNotificationsEnabled);
          setLocalFocusAlertPreference(result.focusNotificationsEnabled);
          if (!result.retained) {
            await subscription.unsubscribe();
          }
        }
        if (!subscription) {
          setPushRemindersEnabled(false);
          setFocusNotificationsEnabled(false);
        }
      }
    } catch (error) {
      setNotificationError(
        getErrorMessage(error, "The browser notification request failed."),
      );
    } finally {
      setIsSavingNotifications(false);
    }
  }

  function clearFilters() {
    setSearchInput("");
    setPriorityFilter("ALL");
    setActiveView("all");
  }

  const hasActiveFilters =
    searchInput.trim() !== "" ||
    priorityFilter !== "ALL" ||
    (activeView !== "all" && activeView !== "dashboard");

  if (!isTimeZoneReady) {
    return (
      <main id="main-content" className="mx-auto w-full max-w-5xl px-4 py-12 text-center text-sm text-slate-600">
        Loading your time zone...
      </main>
    );
  }

  return (
    <div className="flex-1 bg-app text-primary md:flex">
      <Sidebar activeView={activeView} onNavigate={setActiveView} counts={taskCounts} />

      <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 px-4 pb-24 pt-4 sm:px-6 sm:pb-28 lg:p-8 md:pb-8">
        <div className="mx-auto max-w-6xl">
          <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                {viewTitles[activeView]}
              </h1>
              <p className="mt-2 text-slate-600">
                Keep your work organized and moving forward.
              </p>
            </div>
            <div className="self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setIsCreateTaskOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <span aria-hidden="true" className="text-lg leading-none">+</span>
                New Task
              </button>
            </div>
            {activeView === "all" && (
              <CurrentDateTime currentTime={currentTime} timeZone={timeZone} />
            )}
          </header>

          {activeView === "deleted" ? (
            <DeletedHistory onRestore={restoreDeletedTask} timeZone={timeZone} />
          ) : activeView === "calendar" ? (
            <CalendarView
              tasks={tasks}
              isLoading={isLoading}
              loadError={loadError}
              onRetry={() => setReloadVersion((version) => version + 1)}
              timeZone={timeZone}
            />
          ) : activeView === "focus" ? (
            <>
              <WeeklyWorkInsights refreshKey={focusRefreshKey} timeZone={timeZone} />
              <FocusNotificationsSetting
                className="mt-6"
                enabled={focusNotificationsEnabled}
                isLoading={isLoadingNotifications}
                onEnabledChange={setFocusNotificationsEnabled}
              />
              <FocusTracker
                timeZone={timeZone}
                onSessionsChanged={handleFocusSessionsChanged}
                onActiveSessionChange={handleActiveFocusSessionChange}
                onSessionCompleted={handleFocusSessionCompleted}
                externalReloadKey={focusReloadKey}
              />
            </>
          ) : activeView === "dashboard" ? (
            <>
              <QuoteOfTheDay timeZone={timeZone} />
              <WeeklyWorkInsights refreshKey={focusRefreshKey} timeZone={timeZone} />

              <section aria-label="Task statistics" className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Total tasks" value={taskCounts.total} accent="text-slate-900" />
                <StatCard label="Pending" value={taskCounts.pending} accent="text-amber-700" />
                <StatCard label="In progress" value={taskCounts.inProgress} accent="text-blue-700" />
                <StatCard label="Completed" value={taskCounts.completed} accent="text-emerald-700" />
              </section>

              <section
                aria-labelledby="completion-progress-heading"
                className="mt-6 rounded-xl border border-slate-200 bg-card p-5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-4">
                  <h2
                    id="completion-progress-heading"
                    className="font-semibold text-slate-900"
                  >
                    Overall progress
                  </h2>
                  <p className="text-sm font-medium text-slate-600">
                    {taskCounts.completed}/{taskCounts.total} tasks completed
                  </p>
                </div>
                <div
                  role="progressbar"
                  aria-label="Task completion progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={completionPercent}
                  aria-valuetext={`${taskCounts.completed} of ${taskCounts.total} tasks completed`}
                  className="mt-3 h-3 overflow-hidden rounded-full bg-slate-200"
                >
                  <div
                    className="h-full rounded-full bg-blue-600 transition-[width] duration-500"
                    style={{ width: `${completionPercent}%` }}
                  />
                </div>
                {taskCounts.total === 0 && (
                  <p className="mt-2 text-sm text-slate-500">
                    Create a task to start tracking your progress.
                  </p>
                )}
              </section>

              <TaskStreakSummary tasks={tasks} timeZone={timeZone} />

              <section
                aria-labelledby="push-reminders-heading"
                className="mt-6 rounded-xl border border-slate-200 bg-card p-5 shadow-sm"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 id="push-reminders-heading" className="font-semibold text-slate-900">
                      Task reminders
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Get a notification after 8:30 a.m. in {timeZone}, one day before an unfinished
                      task is due. If you add a task due tomorrow after that time,
                      you get its reminder immediately. Allow
                      notifications when your browser asks.
                    </p>
                  </div>
                  <label className="flex shrink-0 items-center gap-3 text-sm font-medium text-slate-700">
                    <span>{pushRemindersEnabled ? "On" : "Off"}</span>
                    <input
                      type="checkbox"
                      checked={pushRemindersEnabled}
                      onChange={updatePushReminders}
                      disabled={isLoadingNotifications || isSavingNotifications}
                      className="size-5 accent-blue-600"
                      aria-label="Enable task reminder notifications"
                    />
                  </label>
                </div>
                {isLoadingNotifications && (
                  <p className="mt-2 text-sm text-slate-500">Checking browser notification settings...</p>
                )}
                {notificationError && (
                  <p role="alert" className="mt-3 text-sm text-red-700">
                    {notificationError}
                  </p>
                )}
                <p className="mt-2 text-xs text-slate-500">
                  Notifications require a supported browser and permission. On iPhone or
                  iPad, add TaskManage to your Home Screen first.
                </p>
              </section>

              <FocusNotificationsSetting
                enabled={focusNotificationsEnabled}
                isLoading={isLoadingNotifications}
                onEnabledChange={setFocusNotificationsEnabled}
              />

              <RecentActivity refreshKey={activityRefreshKey} timeZone={timeZone} />
            </>
          ) : null}

          {activeView !== "calendar" &&
            activeView !== "dashboard" &&
            activeView !== "focus" &&
            activeView !== "deleted" && (
          <section aria-labelledby="task-list-heading" className="mt-9">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 id="task-list-heading" className="text-xl font-semibold text-slate-900">
                  {viewTitles[activeView]}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {visibleTasks.length} {visibleTasks.length === 1 ? "task" : "tasks"}
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-[minmax(12rem,1fr)_auto_auto]">
                <label className="sr-only" htmlFor="task-search">Search tasks</label>
                <input
                  id="task-search"
                  type="search"
                  placeholder="Search title or description"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  className="min-w-0 rounded-lg border border-slate-300 bg-card px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <label className="sr-only" htmlFor="priority-filter">Filter by priority</label>
                <select
                  id="priority-filter"
                  value={priorityFilter}
                  onChange={(event) => setPriorityFilter(event.target.value)}
                  className="rounded-lg border border-slate-300 bg-card px-3 py-2 text-sm"
                >
                  <option value="ALL">All priorities</option>
                  <option value="HIGH">High priority</option>
                  <option value="MEDIUM">Medium priority</option>
                  <option value="LOW">Low priority</option>
                </select>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-lg border border-slate-300 bg-card px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>

            <TaskList
              tasks={visibleTasks}
              totalTasks={tasks.length}
              today={today}
              hasActiveFilters={hasActiveFilters}
              onClearFilters={clearFilters}
              isLoading={isLoading}
              loadError={loadError}
              onRetry={() => setReloadVersion((version) => version + 1)}
              busyTaskIds={busyTaskIds}
              onSave={updateTask}
              onDelete={requestTaskDelete}
              onToggleComplete={toggleTaskCompletion}
              showCelebrationForTaskId={recentlyCompletedTaskId}
            />
          </section>
          )}
        </div>
      </main>

      {isCreateTaskOpen && (
        <div className="fixed inset-0 z-[60]">
          <button
            type="button"
            aria-label="Close new task form"
            onClick={() => !isBusy && setIsCreateTaskOpen(false)}
            className="absolute inset-0 bg-black/45"
          />
          <aside
            id="create-task-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-task-heading"
            className="absolute inset-y-0 right-0 w-full max-w-2xl overflow-y-auto border-l border-subtle bg-app p-4 shadow-2xl sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2 id="create-task-heading" className="text-xl font-semibold text-primary">
                New Task
              </h2>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setIsCreateTaskOpen(false)}
                className="rounded-lg border border-subtle px-3 py-2 text-sm font-medium text-secondary hover:bg-surface disabled:opacity-60"
              >
                Close
              </button>
            </div>
            <TaskForm
              key={formVersion}
              onSubmit={addTask}
              isSubmitting={isBusy}
              autoFocusTitle
            />
          </aside>
        </div>
      )}

      {(actionError || actionNotice || undoCompletion || reminderNotice || focusCompletionNotice) && (
        <div
          aria-live="polite"
          className="fixed right-4 bottom-24 left-4 z-[65] space-y-2 md:bottom-4 md:left-auto md:w-full md:max-w-md"
        >
          {actionError && (
            <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-card p-4 text-sm text-accent-red shadow-lg">
              <span>{actionError}</span>
              <button type="button" onClick={() => setActionError("")} aria-label="Dismiss error" className="font-semibold">×</button>
            </div>
          )}
          {(actionNotice || undoCompletion) && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-200 bg-card p-4 text-sm text-green-800 shadow-lg">
              {actionNotice && <span>{actionNotice}</span>}
              {undoCompletion && (
                <button
                  type="button"
                  onClick={undoTaskCompletion}
                  disabled={busyTaskIds.includes(undoCompletion.taskId)}
                  className="font-semibold underline underline-offset-2 disabled:opacity-60"
                >
                  Undo
                </button>
              )}
              <button type="button" onClick={() => { setActionNotice(""); setUndoCompletion(null); }} aria-label="Dismiss notice" className="font-semibold">×</button>
            </div>
          )}
          {reminderNotice && (
            <div role="status" className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-card p-4 text-sm text-accent-amber shadow-lg">
              <span>{reminderNotice}</span>
              <button type="button" onClick={() => setReminderNotice("")} aria-label="Dismiss reminder notice" className="font-semibold">×</button>
            </div>
          )}
          {focusCompletionNotice && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-300 bg-card p-4 text-sm text-blue-800 shadow-lg">
              <div>
                <p className="font-semibold">{focusCompletionNotice.title}</p>
                <p className="mt-0.5">{focusCompletionNotice.body}</p>
              </div>
              <button
                type="button"
                onClick={() => setFocusCompletionNotice(null)}
                className="rounded-lg border border-blue-300 px-3 py-1.5 text-xs font-semibold hover:bg-blue-100"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDeleteTask)}
        title="Move task to Deleted History?"
        description={pendingDeleteTask ? `“${pendingDeleteTask.title}” will stay in Deleted History for 24 hours before permanent removal.` : ""}
        confirmLabel="Move to Deleted"
        isConfirming={Boolean(pendingDeleteTask && busyTaskIds.includes(pendingDeleteTask.id))}
        onConfirm={confirmTaskDelete}
        onCancel={() => setPendingDeleteTask(null)}
      />
    </div>
  );
}
