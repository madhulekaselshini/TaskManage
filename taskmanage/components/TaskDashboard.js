"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import Sidebar from "./Sidebar";
import ConfirmDialog from "./ConfirmDialog";
import TaskList from "./TaskList";
import TaskForm from "./TaskForm";
import TodayCockpit from "./TodayCockpit";
import TodayDueTasks from "./TodayDueTasks";
import TodayTaskList from "./TodayTaskList";
import CalendarView from "./CalendarView";
import RecentActivity from "./RecentActivity";
import QuoteOfTheDay from "./QuoteOfTheDay";
import FocusTracker from "./FocusTracker";
import WeeklyWorkInsights from "./WeeklyWorkInsights";
import ActivityTimeline from "./ActivityTimeline";
import DeletedHistory from "./DeletedHistory";
import ProjectsView from "./ProjectsView";
import GoalsView from "./GoalsView";
import ProfileView from "./ProfileView";
import {
  notifyFocusSessionCompleted,
  requestFocusNotificationPermission,
} from "@/lib/focus-alert-client";
import { buildFocusCompletionNotification } from "@/lib/focus-notifications";
import {
  ARCHIVE_FILTER_OPTIONS,
  DUE_DATE_FILTER_OPTIONS,
  matchesDueDateFilter,
  sortTasks,
  TASK_SORT_OPTIONS,
} from "@/lib/task-organization";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";
import { getLocalDateKey } from "@/lib/weekly-work";
import { fetchWithRecovery } from "@/lib/client-fetch";

const viewTitles = {
  dashboard: "Dashboard",
  calendar: "Calendar",
  focus: "Focus Tracker",
  projects: "Projects & Challenges",
  goals: "Long-Term Goals",
  timeline: "Activity Timeline",
  dueToday: "Due Today",
  all: "My Tasks",
  PENDING: "Pending Tasks",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed Tasks",
  archived: "Archived Tasks",
  deleted: "Deleted History",
  profile: "Profile",
};

const viewPaths = {
  dashboard: "/",
  all: "/tasks",
  projects: "/projects",
  goals: "/goals",
  timeline: "/timeline",
  profile: "/profile",
  calendar: "/?view=calendar",
  focus: "/?view=focus",
  dueToday: "/?view=dueToday",
  PENDING: "/?view=PENDING",
  IN_PROGRESS: "/?view=IN_PROGRESS",
  COMPLETED: "/?view=COMPLETED",
  archived: "/?view=archived",
  deleted: "/?view=deleted",
};

async function readTaskResponse(response, fallbackError = "The task request failed.") {
  if (response.status === 204) {
    return null;
  }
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

function getTomorrowDateKey(dateKey) {
  const tomorrow = new Date(`${dateKey}T00:00:00.000Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  return tomorrow.toISOString().slice(0, 10);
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

export default function TaskDashboard({
  userName,
  initialTimeZone,
  initialTimeZoneInitialized,
  initialQuote,
  initialNow,
  initialView = "dashboard",
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [goals, setGoals] = useState([]);
  const [savedViews, setSavedViews] = useState([]);
  const [deletedTaskCount, setDeletedTaskCount] = useState(0);
  const [activeView, setActiveView] = useState(initialView);

  const [searchInput, setSearchInput] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [dueDateFilter, setDueDateFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("newest");
  const [archiveFilter, setArchiveFilter] = useState(
    initialView === "archived" ? "archived" : "active",
  );
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [goalFilter, setGoalFilter] = useState("ALL");

  const [isSaveViewOpen, setIsSaveViewOpen] = useState(false);
  const [newViewName, setNewViewName] = useState("");
  const [isSavingView, setIsSavingView] = useState(false);

  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [isBulkSelectionMode, setIsBulkSelectionMode] = useState(false);
  const [bulkTargetProjectId, setBulkTargetProjectId] = useState("");
  const [isBulkBusy, setIsBulkBusy] = useState(false);
  const [pendingBulkDelete, setPendingBulkDelete] = useState(false);

  const [formVersion, setFormVersion] = useState(0);
  const [busyTaskIds, setBusyTaskIds] = useState([]);
  const [pendingDeleteTask, setPendingDeleteTask] = useState(null);
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [draftTaskDefaults, setDraftTaskDefaults] = useState(null);

  const [focusTaskTitle, setFocusTaskTitle] = useState("");
  const [focusTaskId, setFocusTaskId] = useState("");
  const [focusProjectId, setFocusProjectId] = useState("");
  const [preferredFocusDurationMinutes, setPreferredFocusDurationMinutes] =
    useState(null);

  const [reloadVersion, setReloadVersion] = useState(0);
  const [projectsRefreshKey, setProjectsRefreshKey] = useState(0);
  const [goalsRefreshKey, setGoalsRefreshKey] = useState(0);
  const [activityRefreshKey, setActivityRefreshKey] = useState(0);
  const [focusRefreshKey, setFocusRefreshKey] = useState(0);
  const [focusReloadKey, setFocusReloadKey] = useState(0);
  const [activeFocusSession, setActiveFocusSession] = useState(null);
  const [focusClockOffsetMs, setFocusClockOffsetMs] = useState(0);
  const [focusCompletionNotice, setFocusCompletionNotice] = useState(null);
  const endingFocusSessionIdRef = useRef(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState("");
  const [goalsLoading, setGoalsLoading] = useState(true);
  const [goalsError, setGoalsError] = useState("");

  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const [progressionCelebration, setProgressionCelebration] = useState(null);
  const [undoCompletion, setUndoCompletion] = useState(null);
  const [reminderNotice, setReminderNotice] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const isBusyRef = useRef(isBusy);
  const [timeZone, setTimeZone] = useState(
    initialTimeZone || DEFAULT_TIME_ZONE,
  );
  const [isTimeZoneReady, setIsTimeZoneReady] = useState(
    Boolean(initialTimeZoneInitialized),
  );
  const [currentTime, setCurrentTime] = useState(() => new Date(initialNow));
  const today = getLocalDateKey(currentTime, timeZone) ?? "";

  useEffect(() => {
    isBusyRef.current = isBusy;
  }, [isBusy]);

  const navigateToView = useCallback((view) => {
    if (view !== "focus") {
      setFocusTaskTitle("");
      setFocusTaskId("");
      setFocusProjectId("");
    }
    if (view === "archived") {
      setArchiveFilter("archived");
    } else if (
      view === "all" ||
      view === "dueToday" ||
      view === "PENDING" ||
      view === "IN_PROGRESS" ||
      view === "COMPLETED"
    ) {
      setArchiveFilter((current) =>
        current === "archived" ? "active" : current,
      );
    }
    setSelectedTaskIds([]);
    setIsBulkSelectionMode(false);
    setActiveView(view);
    if (typeof window !== "undefined") {
      const targetPath = viewPaths[view] ?? "/";
      const currentPath = `${window.location.pathname}${window.location.search}`;
      if (currentPath !== targetPath) {
        router.replace(targetPath, { scroll: false });
      }
    }
  }, [router]);

  useEffect(() => {
    if (!isCreateTaskOpen) return undefined;
    const previousFocus = document.activeElement;
    const drawer = document.getElementById("create-task-drawer");
    drawer?.querySelector("input, select, textarea, button")?.focus();
    function handleKeyDown(event) {
      if (event.key === "Escape" && !isBusyRef.current) closeTaskDrawer();
      if (event.key === "Tab" && drawer) {
        const focusable = [
          ...drawer.querySelectorAll(
            "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)",
          ),
        ];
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
        const response = await fetchWithRecovery("/api/tasks/deleted", {
          cache: "no-store",
        });
        const data = await readTaskResponse(
          response,
          "Could not load Deleted History.",
        );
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

  const refreshProjectsAndGoals = useCallback(() => {
    setProjectsRefreshKey((current) => current + 1);
    setGoalsRefreshKey((current) => current + 1);
  }, []);

  const handleFocusSessionsChanged = useCallback(() => {
    setFocusRefreshKey((current) => current + 1);
    setProjectsRefreshKey((current) => current + 1);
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
    setProjectsRefreshKey((current) => current + 1);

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
      if (initialTimeZoneInitialized) {
        setIsTimeZoneReady(true);
        return;
      }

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
  }, [initialTimeZoneInitialized]);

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
        const response = await fetchWithRecovery("/api/focus", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          return;
        }
        const data = await response.json();
        setPreferredFocusDurationMinutes(
          data?.preferredFocusDurationMinutes ?? null,
        );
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

    const expectedServerMs = Date.parse(
      activeFocusSession.expectedCompletionAt,
    );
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
              const latestResponse = await fetchWithRecovery(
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
    if (!isTimeZoneReady) {
      return undefined;
    }

    const controller = new AbortController();

    async function loadTasks() {
      setIsLoading(true);
      setLoadError("");

      try {
        const response = await fetchWithRecovery("/api/tasks", {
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

  useEffect(() => {
    if (!isTimeZoneReady) return undefined;
    const controller = new AbortController();

    async function loadProjects() {
      setProjectsLoading(true);
      setProjectsError("");
      try {
        const response = await fetchWithRecovery("/api/projects", {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await readTaskResponse(response, "Could not load projects.");
        if (Array.isArray(data.projects)) {
          setProjects(data.projects);
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        setProjectsError(getErrorMessage(error, "Could not load projects."));
      } finally {
        if (!controller.signal.aborted) {
          setProjectsLoading(false);
        }
      }
    }

    loadProjects();
    return () => controller.abort();
  }, [projectsRefreshKey, isTimeZoneReady]);

  useEffect(() => {
    if (!isTimeZoneReady) return undefined;
    const controller = new AbortController();

    async function loadGoals() {
      setGoalsLoading(true);
      setGoalsError("");
      try {
        const response = await fetchWithRecovery("/api/goals", {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await readTaskResponse(response, "Could not load goals.");
        if (Array.isArray(data.goals)) {
          setGoals(data.goals);
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        setGoalsError(getErrorMessage(error, "Could not load goals."));
      } finally {
        if (!controller.signal.aborted) {
          setGoalsLoading(false);
        }
      }
    }

    loadGoals();
    return () => controller.abort();
  }, [goalsRefreshKey, isTimeZoneReady]);

  useEffect(() => {
    if (!isTimeZoneReady) return undefined;
    const controller = new AbortController();

    async function loadSavedViews() {
      try {
        const response = await fetchWithRecovery("/api/saved-views", {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await readTaskResponse(response, "Could not load saved views.");
        if (Array.isArray(data?.views)) {
          setSavedViews(data.views);
        }
      } catch {
        // Saved views are optional convenience filters.
      }
    }

    loadSavedViews();
    return () => controller.abort();
  }, [isTimeZoneReady]);

  const activeTasks = useMemo(
    () => tasks.filter((task) => !task.archived),
    [tasks],
  );

  const taskCounts = useMemo(
    () => ({
      total: activeTasks.length,
      pending: activeTasks.filter((task) => task.status === "PENDING").length,
      inProgress: activeTasks.filter((task) => task.status === "IN_PROGRESS")
        .length,
      completed: activeTasks.filter((task) => task.status === "COMPLETED")
        .length,
      dueToday: activeTasks.filter(
        (task) => task.dueDate === today && task.status !== "COMPLETED",
      ).length,
      archived: tasks.filter((task) => task.archived).length,
      deleted: deletedTaskCount,
      projects: projects.filter((project) => !project.archived).length,
      goals: goals.filter((goal) => goal.status === "ACTIVE").length,
    }),
    [activeTasks, deletedTaskCount, goals, projects, tasks, today],
  );

  const visibleTasks = useMemo(() => {
    const normalizedSearch = searchInput.trim().toLowerCase();

    const filtered = tasks.filter((task) => {
      const effectiveArchive =
        activeView === "archived" ? "archived" : archiveFilter;
      const matchesArchive =
        effectiveArchive === "all" ||
        (effectiveArchive === "active" ? !task.archived : task.archived);

      const matchesView =
        activeView === "dashboard" ||
        activeView === "all" ||
        activeView === "archived" ||
        (activeView === "dueToday" &&
          task.dueDate === today &&
          task.status !== "COMPLETED") ||
        task.status === activeView;

      const matchesSearch =
        !normalizedSearch ||
        task.title.toLowerCase().includes(normalizedSearch) ||
        task.description.toLowerCase().includes(normalizedSearch);

      const matchesPriority =
        priorityFilter === "ALL" || task.priority === priorityFilter;

      const matchesDue = matchesDueDateFilter(task, dueDateFilter, today);

      const matchesProject =
        projectFilter === "ALL" ||
        (projectFilter === "UNASSIGNED"
          ? !task.projectId
          : task.projectId === projectFilter);

      const matchesGoal =
        goalFilter === "ALL" ||
        (goalFilter === "UNASSIGNED"
          ? !task.goalId
          : task.goalId === goalFilter);

      return (
        matchesArchive &&
        matchesView &&
        matchesSearch &&
        matchesPriority &&
        matchesDue &&
        matchesProject &&
        matchesGoal
      );
    });

    return sortTasks(filtered, sortBy, today);
  }, [
    tasks,
    activeView,
    archiveFilter,
    searchInput,
    priorityFilter,
    dueDateFilter,
    projectFilter,
    goalFilter,
    sortBy,
    today,
  ]);

  function announceProgression(progression) {
    if (!progression) return false;
    setActionNotice(`${progression.xpDelta >= 0 ? "+" : ""}${progression.xpDelta} XP · Level ${progression.level} · ${progression.rankTitle}`);
    if (progression.levelUp || progression.newAchievements?.length) {
      setProgressionCelebration(progression);
    }
    return true;
  }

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
      refreshProjectsAndGoals();
      if (!announceProgression(data.progression)) setActionNotice("Task created.");
      setReminderNotice(data.reminderWarning || "");
      setIsCreateTaskOpen(false);
      setDraftTaskDefaults(null);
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
    setBusyTaskIds((current) =>
      current.includes(id) ? current : [...current, id],
    );

    try {
      const response = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      const data = await readTaskResponse(response);
      const { task } = data;
      setActivityRefreshKey((currentVersion) => currentVersion + 1);
      refreshProjectsAndGoals();
      setTasks((currentTasks) => {
        const updatedTasks = currentTasks
          .filter((currentTask) => currentTask.id !== data.removedNextTaskId)
          .map((currentTask) =>
            currentTask.id === task.id ? task : currentTask,
          );
        if (
          data.nextTask &&
          !updatedTasks.some(
            (currentTask) => currentTask.id === data.nextTask.id,
          )
        ) {
          updatedTasks.unshift(data.nextTask);
        }

        return updatedTasks;
      });
      setActionNotice(
        data.progression
          ? `${data.progression.xpDelta >= 0 ? "+" : ""}${data.progression.xpDelta} XP · Level ${data.progression.level} · ${data.progression.rankTitle}`
          : data.nextTask
          ? "Next occurrence added to your task list."
          : data.removedNextTaskId
            ? "Task reopened; its pending next occurrence was removed."
            : Object.hasOwn(changes, "archived")
              ? changes.archived
                ? "Task archived."
                : "Task unarchived."
              : "",
      );
      if (data.progression?.levelUp || data.progression?.newAchievements?.length) {
        setProgressionCelebration(data.progression);
      }
      setReminderNotice(data.reminderWarning || "");
      return data;
    } catch (error) {
      setActionError(getErrorMessage(error));
      return false;
    } finally {
      setBusyTaskIds((current) => current.filter((taskId) => taskId !== id));
    }
  }

  async function snoozeTaskUntilTomorrow(task) {
    const result = await updateTask(task.id, {
      dueDate: getTomorrowDateKey(today),
    });
    if (result) setActionNotice("Task rescheduled for tomorrow.");
  }

  function editTaskFromToday(task) {
    setDraftTaskDefaults(null);
    setEditingTask(task);
    setFormVersion((version) => version + 1);
    setIsCreateTaskOpen(true);
  }

  function openNewTaskWithDefaults(defaults = null) {
    setEditingTask(null);
    setDraftTaskDefaults(defaults);
    setFormVersion((version) => version + 1);
    setIsCreateTaskOpen(true);
  }

  function closeTaskDrawer() {
    setIsCreateTaskOpen(false);
    setEditingTask(null);
    setDraftTaskDefaults(null);
  }

  async function submitTaskDrawer(changes) {
    if (editingTask) {
      const result = await updateTask(editingTask.id, changes);
      if (result) {
        setEditingTask(null);
        setIsCreateTaskOpen(false);
        setActionNotice("Task updated.");
        return true;
      }
      return false;
    }
    return addTask(changes);
  }

  async function startFocusForTask(task) {
    setFocusTaskTitle(task.title);
    setFocusTaskId(task.id);
    setFocusProjectId(task.projectId ?? "");
    navigateToView("focus");
    if (activeFocusSession) return;

    setBusyTaskIds((current) =>
      current.includes(task.id) ? current : [...current, task.id],
    );
    requestFocusNotificationPermission().catch(() => {});
    try {
      const response = await fetch("/api/focus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          durationMinutes: preferredFocusDurationMinutes || 30,
          taskId: task.id,
          projectId: task.projectId ?? null,
        }),
      });
      const data = await readTaskResponse(
        response,
        "Could not start a Focus session.",
      );
      setActiveFocusSession(data.session);
      const offsetMs = data.serverNow
        ? Date.parse(data.serverNow) - Date.now()
        : 0;
      setFocusClockOffsetMs(Number.isFinite(offsetMs) ? offsetMs : 0);
      setFocusReloadKey((key) => key + 1);
    } catch (error) {
      setActionError(
        getErrorMessage(error, "Could not start a Focus session."),
      );
    } finally {
      setBusyTaskIds((current) => current.filter((id) => id !== task.id));
    }
  }

  async function startFocusForProject(project) {
    setFocusTaskTitle(project.title);
    setFocusTaskId("");
    setFocusProjectId(project.id);
    navigateToView("focus");
    if (activeFocusSession) return;

    requestFocusNotificationPermission().catch(() => {});
    try {
      const response = await fetch("/api/focus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          durationMinutes: preferredFocusDurationMinutes || 30,
          projectId: project.id,
        }),
      });
      const data = await readTaskResponse(
        response,
        "Could not start a Focus session.",
      );
      setActiveFocusSession(data.session);
      const offsetMs = data.serverNow
        ? Date.parse(data.serverNow) - Date.now()
        : 0;
      setFocusClockOffsetMs(Number.isFinite(offsetMs) ? offsetMs : 0);
      setFocusReloadKey((key) => key + 1);
    } catch (error) {
      setActionError(
        getErrorMessage(error, "Could not start a Focus session."),
      );
    }
  }

  async function toggleTaskCompletion(task) {
    setUndoCompletion(null);
    const nextStatus = task.status === "COMPLETED" ? "PENDING" : "COMPLETED";
    const result = await updateTask(task.id, { status: nextStatus });

    if (result && nextStatus === "COMPLETED") {
      setUndoCompletion({ taskId: task.id, previousStatus: task.status });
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
    setBusyTaskIds((current) =>
      current.includes(task.id) ? current : [...current, task.id],
    );

    try {
      const response = await fetch(`/api/tasks/${encodeURIComponent(task.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        await readTaskResponse(response);
      }

      setTasks((currentTasks) =>
        currentTasks.filter((item) => item.id !== task.id),
      );
      setSelectedTaskIds((current) => current.filter((id) => id !== task.id));
      setDeletedTaskCount((count) => count + 1);
      setActivityRefreshKey((currentVersion) => currentVersion + 1);
      refreshProjectsAndGoals();
      setPendingDeleteTask(null);
      setActionNotice("Task moved to Deleted History.");
    } catch (error) {
      setActionError(getErrorMessage(error));
      setPendingDeleteTask(null);
    } finally {
      setBusyTaskIds((current) =>
        current.filter((taskId) => taskId !== task.id),
      );
    }
  }

  function restoreDeletedTask(task) {
    setDeletedTaskCount((count) => Math.max(0, count - 1));
    setTasks((currentTasks) =>
      [...currentTasks.filter((currentTask) => currentTask.id !== task.id), task].sort(
        (firstTask, secondTask) =>
          new Date(secondTask.createdAt).getTime() -
          new Date(firstTask.createdAt).getTime(),
      ),
    );
    setActivityRefreshKey((currentVersion) => currentVersion + 1);
    refreshProjectsAndGoals();
  }

  function toggleTaskSelection(id) {
    setSelectedTaskIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  function selectAllVisible() {
    setSelectedTaskIds(visibleTasks.map((task) => task.id));
  }

  async function runBulkAction(action, extraPayload = {}) {
    if (selectedTaskIds.length === 0 || isBulkBusy) return;
    setIsBulkBusy(true);
    setActionError("");
    setActionNotice("");

    try {
      const response = await fetch("/api/tasks/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          taskIds: selectedTaskIds,
          ...extraPayload,
        }),
      });
      const data = await readTaskResponse(response, "Bulk action failed.");

      if (action === "delete") {
        const removedSet = new Set(data.removedIds ?? selectedTaskIds);
        setTasks((current) => current.filter((t) => !removedSet.has(t.id)));
        setDeletedTaskCount((count) => count + removedSet.size);
        setActionNotice(`${removedSet.size} tasks moved to Deleted History.`);
      } else {
        const updatedMap = new Map((data.tasks ?? []).map((t) => [t.id, t]));
        setTasks((current) => {
          const next = current.map((t) => updatedMap.get(t.id) ?? t);
          for (const created of data.nextTasks ?? []) {
            if (!next.some((item) => item.id === created.id)) {
              next.unshift(created);
            }
          }
          return next;
        });
        const labelMap = {
          complete: "Selected tasks completed.",
          move: "Selected tasks moved.",
          archive: "Selected tasks archived.",
          unarchive: "Selected tasks unarchived.",
        };
        setActionNotice(labelMap[action] || "Tasks updated.");
      }
      announceProgression(data.progression);

      setSelectedTaskIds([]);
      setPendingBulkDelete(false);
      setActivityRefreshKey((v) => v + 1);
      refreshProjectsAndGoals();
    } catch (error) {
      setActionError(getErrorMessage(error, "Bulk action failed."));
      setPendingBulkDelete(false);
    } finally {
      setIsBulkBusy(false);
    }
  }

  async function saveCurrentView(event) {
    event.preventDefault();
    const name = newViewName.trim();
    if (!name || isSavingView) return;

    setIsSavingView(true);
    setActionError("");
    try {
      const response = await fetch("/api/saved-views", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          filters: {
            search: searchInput,
            statusView: activeView === "archived" ? "archived" : activeView,
            priority: priorityFilter,
            dueDateFilter,
            sortBy,
            archiveFilter,
            projectId: projectFilter,
            goalId: goalFilter,
          },
        }),
      });
      const data = await readTaskResponse(response, "Could not save view.");
      if (data?.view) {
        setSavedViews((current) => [...current, data.view]);
        setNewViewName("");
        setIsSaveViewOpen(false);
        setActionNotice(`Saved view “${data.view.name}”.`);
      }
    } catch (error) {
      setActionError(getErrorMessage(error, "Could not save view."));
    } finally {
      setIsSavingView(false);
    }
  }

  function applySavedView(view) {
    const f = view.filters ?? {};
    setSearchInput(f.search ?? "");
    setPriorityFilter(f.priority ?? "ALL");
    setDueDateFilter(f.dueDateFilter ?? "ALL");
    setSortBy(f.sortBy ?? "newest");
    setArchiveFilter(f.archiveFilter ?? "active");
    setProjectFilter(f.projectId ?? "ALL");
    setGoalFilter(f.goalId ?? "ALL");
    if (f.statusView) {
      navigateToView(f.statusView);
    } else {
      navigateToView("all");
    }
  }

  async function deleteSavedView(viewId) {
    setActionError("");
    try {
      const response = await fetch(
        `/api/saved-views/${encodeURIComponent(viewId)}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        await readTaskResponse(response, "Could not delete saved view.");
      }
      setSavedViews((current) => current.filter((v) => v.id !== viewId));
    } catch (error) {
      setActionError(getErrorMessage(error, "Could not delete saved view."));
    }
  }

  function clearFilters() {
    setSearchInput("");
    setPriorityFilter("ALL");
    setDueDateFilter("ALL");
    setSortBy("newest");
    setArchiveFilter("active");
    setProjectFilter("ALL");
    setGoalFilter("ALL");
    navigateToView("all");
  }

  const hasActiveFilters =
    searchInput.trim() !== "" ||
    priorityFilter !== "ALL" ||
    dueDateFilter !== "ALL" ||
    sortBy !== "newest" ||
    archiveFilter !== "active" ||
    projectFilter !== "ALL" ||
    goalFilter !== "ALL" ||
    (activeView !== "all" && activeView !== "dashboard");

  const isTaskListView =
    activeView !== "calendar" &&
    activeView !== "dashboard" &&
    activeView !== "focus" &&
    activeView !== "deleted" &&
    activeView !== "projects" &&
    activeView !== "goals" &&
    activeView !== "timeline" &&
    activeView !== "profile";

  if (!isTimeZoneReady) {
    return (
      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl px-4 py-12 text-center text-sm text-slate-600"
      >
        Loading your time zone...
      </main>
    );
  }

  return (
    <div className="flex-1 bg-app text-primary md:flex">
      <Sidebar
        activeView={activeView}
        onNavigate={navigateToView}
        counts={taskCounts}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="min-w-0 flex-1 px-4 pb-24 pt-4 sm:px-6 sm:pb-28 lg:p-8 md:pb-8"
      >
        <div className="mx-auto max-w-6xl">
          {activeView !== "profile" && (
            <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              {activeView !== "dashboard" && (
                <div>
                  <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                    {viewTitles[activeView]}
                  </h1>
                  <p className="mt-2 text-slate-600">
                    Keep your work organized and moving forward.
                  </p>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => openNewTaskWithDefaults(null)}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <span aria-hidden="true" className="text-lg leading-none">
                    +
                  </span>
                  New Task
                </button>
                {activeView === "all" && (
                  <CurrentDateTime
                    currentTime={currentTime}
                    timeZone={timeZone}
                  />
                )}
              </div>
            </header>
          )}

          {activeView === "deleted" ? (
            <DeletedHistory
              onRestore={restoreDeletedTask}
              timeZone={timeZone}
            />
          ) : activeView === "calendar" ? (
            <CalendarView
              tasks={tasks}
              isLoading={isLoading}
              loadError={loadError}
              timeZone={timeZone}
              busyTaskIds={busyTaskIds}
              onToggleComplete={toggleTaskCompletion}
              onEditTask={editTaskFromToday}
              onCreateTaskForDate={(dateKey) =>
                openNewTaskWithDefaults({ dueDate: dateKey })
              }
            />
          ) : activeView === "focus" ? (
            <>
              <WeeklyWorkInsights
                refreshKey={`${focusRefreshKey}:${activityRefreshKey}`}
                timeZone={timeZone}
              />
              <FocusTracker
                key={`${focusTaskId}-${focusProjectId}`}
                timeZone={timeZone}
                taskTitle={focusTaskTitle}
                tasks={tasks}
                projects={projects}
                initialTaskId={focusTaskId}
                initialProjectId={focusProjectId}
                onSessionsChanged={handleFocusSessionsChanged}
                onActiveSessionChange={handleActiveFocusSessionChange}
                onSessionCompleted={handleFocusSessionCompleted}
                externalReloadKey={focusReloadKey}
              />
            </>
          ) : activeView === "projects" ? (
            <ProjectsView
              projects={projects}
              goals={goals}
              isLoading={projectsLoading}
              loadError={projectsError}
              onProjectsChanged={async () => {
                refreshProjectsAndGoals();
              }}
              onToggleTaskComplete={toggleTaskCompletion}
              onCreateTaskInProject={(project) =>
                openNewTaskWithDefaults({
                  projectId: project.id,
                  goalId: project.goalId ?? "",
                })
              }
              onStartFocusForProject={startFocusForProject}
              onOpenProjectTasks={(projectId) => {
                setProjectFilter(projectId);
                navigateToView("all");
              }}
            />
          ) : activeView === "goals" ? (
            <GoalsView
              goals={goals}
              projects={projects}
              tasks={tasks}
              isLoading={goalsLoading}
              loadError={goalsError}
              onGoalsChanged={async () => {
                refreshProjectsAndGoals();
                setReloadVersion((v) => v + 1);
              }}
            />
          ) : activeView === "timeline" ? (
            <ActivityTimeline
              tasks={tasks}
              timeZone={timeZone}
              refreshKey={`${activityRefreshKey}:${focusRefreshKey}`}
            />
          ) : activeView === "profile" ? (
            <ProfileView />
          ) : activeView === "dashboard" ? (
            <>
              <TodayCockpit
                userName={userName}
                tasks={tasks}
                today={today}
                timeZone={timeZone}
                activeFocusSession={activeFocusSession}
                focusClockOffsetMs={focusClockOffsetMs}
                initialNow={initialNow}
                isLoading={isLoading}
              />
              <TodayTaskList
                tasks={tasks}
                today={today}
                isLoading={isLoading}
                busyTaskIds={busyTaskIds}
                onToggleComplete={toggleTaskCompletion}
                onSnooze={snoozeTaskUntilTomorrow}
                onEdit={editTaskFromToday}
                onStartFocus={startFocusForTask}
              />
              <QuoteOfTheDay timeZone={timeZone} initialQuote={initialQuote} />
              <WeeklyWorkInsights
                refreshKey={`${focusRefreshKey}:${activityRefreshKey}`}
                timeZone={timeZone}
              />
              <RecentActivity
                refreshKey={activityRefreshKey}
                timeZone={timeZone}
              />
            </>
          ) : null}

          {activeView === "all" && (
            <TodayDueTasks
              tasks={tasks}
              today={today}
              projects={projects}
              goals={goals}
              isLoading={isLoading}
              loadError={loadError}
              busyTaskIds={busyTaskIds}
              onSave={updateTask}
              onDelete={requestTaskDelete}
              onToggleComplete={toggleTaskCompletion}
              onStartFocus={startFocusForTask}
            />
          )}

          {isTaskListView && (
            <section aria-labelledby="task-list-heading" className="mt-8 space-y-4">
              <div className="flex flex-col gap-3 rounded-xl border border-subtle bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2
                      id="task-list-heading"
                      className="text-xl font-semibold text-slate-900"
                    >
                      {activeView === "all" ? "All tasks" : viewTitles[activeView]}
                    </h2>
                    <p className="mt-0.5 text-sm text-slate-500">
                      {visibleTasks.length}{" "}
                      {visibleTasks.length === 1 ? "task" : "tasks"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeView === "all" && (
                      <button
                        type="button"
                        aria-pressed={isBulkSelectionMode}
                        onClick={() => {
                          setSelectedTaskIds([]);
                          setIsBulkSelectionMode((current) => !current);
                        }}
                        className="rounded-lg border border-subtle px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-surface"
                      >
                        {isBulkSelectionMode ? "Cancel Selection" : "Select Tasks"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsSaveViewOpen((open) => !open)}
                      className="rounded-lg border border-subtle px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-surface"
                    >
                      {isSaveViewOpen ? "Cancel" : "+ Save view"}
                    </button>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="rounded-lg border border-slate-300 bg-card px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                </div>

                {isSaveViewOpen && (
                  <form
                    onSubmit={saveCurrentView}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-subtle bg-surface p-2.5"
                  >
                    <input
                      type="text"
                      maxLength={60}
                      required
                      value={newViewName}
                      onChange={(e) => setNewViewName(e.target.value)}
                      placeholder="View name (e.g. Overdue High Priority)"
                      className="min-w-48 flex-1 rounded-lg border border-subtle bg-card px-3 py-1.5 text-sm text-primary"
                    />
                    <button
                      type="submit"
                      disabled={isSavingView}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      {isSavingView ? "Saving..." : "Save filter view"}
                    </button>
                  </form>
                )}

                {savedViews.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-subtle pt-3">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                      Saved views:
                    </span>
                    {savedViews.map((view) => (
                      <span
                        key={view.id}
                        className="inline-flex items-center gap-1 rounded-full border border-subtle bg-surface pl-3 pr-1.5 py-1 text-xs font-medium text-primary"
                      >
                        <button
                          type="button"
                          onClick={() => applySavedView(view)}
                          className="hover:text-accent-blue"
                        >
                          {view.name}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete saved view ${view.name}`}
                          onClick={() => deleteSavedView(view.id)}
                          className="rounded-full px-1 text-muted hover:bg-card hover:text-red-600"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                  <div className="lg:col-span-2">
                    <label className="sr-only" htmlFor="task-search">
                      Search tasks
                    </label>
                    <input
                      id="task-search"
                      type="search"
                      placeholder="Search title or description"
                      value={searchInput}
                      onChange={(event) => setSearchInput(event.target.value)}
                      className="w-full min-w-0 rounded-lg border border-slate-300 bg-card px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                  <div>
                    <label className="sr-only" htmlFor="task-sort">
                      Sort tasks
                    </label>
                    <select
                      id="task-sort"
                      value={sortBy}
                      onChange={(event) => setSortBy(event.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-sm"
                    >
                      {TASK_SORT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          Sort: {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="sr-only" htmlFor="due-date-filter">
                      Filter by due date
                    </label>
                    <select
                      id="due-date-filter"
                      value={dueDateFilter}
                      onChange={(event) => setDueDateFilter(event.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-sm"
                    >
                      {DUE_DATE_FILTER_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="sr-only" htmlFor="priority-filter">
                      Filter by priority
                    </label>
                    <select
                      id="priority-filter"
                      value={priorityFilter}
                      onChange={(event) => setPriorityFilter(event.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-sm"
                    >
                      <option value="ALL">All priorities</option>
                      <option value="HIGH">High priority</option>
                      <option value="MEDIUM">Medium priority</option>
                      <option value="LOW">Low priority</option>
                    </select>
                  </div>
                  <div>
                    <label className="sr-only" htmlFor="project-filter">
                      Filter by project
                    </label>
                    <select
                      id="project-filter"
                      value={projectFilter}
                      onChange={(event) => setProjectFilter(event.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-sm"
                    >
                      <option value="ALL">All projects</option>
                      <option value="UNASSIGNED">No project</option>
                      {projects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {activeView !== "archived" && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs font-medium text-muted">Show:</span>
                    {ARCHIVE_FILTER_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={archiveFilter === option.value}
                        onClick={() => setArchiveFilter(option.value)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          archiveFilter === option.value
                            ? "bg-blue-600 text-white"
                            : "bg-surface text-secondary hover:bg-muted-surface"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {selectedTaskIds.length > 0 && (
                <div
                  role="region"
                  aria-label="Bulk task actions"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-blue-900">
                      {selectedTaskIds.length} selected
                    </span>
                    <button
                      type="button"
                      onClick={selectAllVisible}
                      className="text-xs font-semibold text-blue-700 underline underline-offset-2"
                    >
                      Select all visible ({visibleTasks.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedTaskIds([])}
                      className="text-xs font-medium text-slate-600 underline underline-offset-2"
                    >
                      Clear
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBulkBusy}
                      onClick={() => runBulkAction("complete")}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      Complete
                    </button>
                    <div className="flex items-center gap-1">
                      <select
                        aria-label="Destination project for selected tasks"
                        value={bulkTargetProjectId}
                        onChange={(e) => setBulkTargetProjectId(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-card px-2 py-1.5 text-xs text-primary"
                      >
                        <option value="">No project</option>
                        {projects.map((project) => (
                          <option key={project.id} value={project.id}>
                            {project.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={isBulkBusy}
                        onClick={() =>
                          runBulkAction("move", {
                            projectId: bulkTargetProjectId || null,
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-card px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        Move
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={isBulkBusy}
                      onClick={() =>
                        runBulkAction(
                          activeView === "archived" || archiveFilter === "archived"
                            ? "unarchive"
                            : "archive",
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-card px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      {activeView === "archived" || archiveFilter === "archived"
                        ? "Unarchive"
                        : "Archive"}
                    </button>
                    <button
                      type="button"
                      disabled={isBulkBusy}
                      onClick={() => setPendingBulkDelete(true)}
                      className="rounded-lg border border-red-200 bg-card px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}

              <TaskList
                tasks={visibleTasks}
                totalTasks={tasks.length}
                today={today}
                projects={projects}
                goals={goals}
                isBulkSelectionMode={
                  activeView === "all" && isBulkSelectionMode
                }
                selectedTaskIds={selectedTaskIds}
                onToggleSelect={toggleTaskSelection}
                hasActiveFilters={hasActiveFilters}
                onClearFilters={clearFilters}
                isLoading={isLoading}
                loadError={loadError}
                busyTaskIds={busyTaskIds}
                onSave={updateTask}
                onDelete={requestTaskDelete}
                onToggleComplete={toggleTaskCompletion}
                onStartFocus={startFocusForTask}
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
            onClick={() => !isBusy && closeTaskDrawer()}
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
              <h2
                id="create-task-heading"
                className="text-xl font-semibold text-primary"
              >
                {editingTask ? "Edit task" : "New Task"}
              </h2>
              <button
                type="button"
                disabled={isBusy}
                onClick={closeTaskDrawer}
                className="rounded-lg border border-subtle px-3 py-2 text-sm font-medium text-secondary hover:bg-surface disabled:opacity-60"
              >
                Close
              </button>
            </div>
            <TaskForm
              key={`${formVersion}-${editingTask?.id || "new"}`}
              initialTask={editingTask || draftTaskDefaults || undefined}
              projects={projects}
              goals={goals}
              onSubmit={submitTaskDrawer}
              onCancel={closeTaskDrawer}
              submitLabel={editingTask ? "Save changes" : "Add task"}
              idPrefix={
                editingTask ? `today-edit-${editingTask.id}` : "create-task"
              }
              isSubmitting={isBusy}
              autoFocusTitle
            />
          </aside>
        </div>
      )}

      {(actionError ||
        actionNotice ||
        undoCompletion ||
        reminderNotice ||
        focusCompletionNotice) && (
        <div
          aria-live="polite"
          className="fixed right-4 bottom-24 left-4 z-[65] space-y-2 md:bottom-4 md:left-auto md:w-full md:max-w-md"
        >
          {actionError && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-card p-4 text-sm text-accent-red shadow-lg"
            >
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError("")}
                aria-label="Dismiss error"
                className="font-semibold"
              >
                ×
              </button>
            </div>
          )}
          {(actionNotice || undoCompletion) && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-200 bg-card p-4 text-sm text-green-800 shadow-lg"
            >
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
              <button
                type="button"
                onClick={() => {
                  setActionNotice("");
                  setUndoCompletion(null);
                }}
                aria-label="Dismiss notice"
                className="font-semibold"
              >
                ×
              </button>
            </div>
          )}
          {reminderNotice && (
            <div
              role="status"
              className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-card p-4 text-sm text-accent-amber shadow-lg"
            >
              <span>{reminderNotice}</span>
              <button
                type="button"
                onClick={() => setReminderNotice("")}
                aria-label="Dismiss reminder notice"
                className="font-semibold"
              >
                ×
              </button>
            </div>
          )}
          {focusCompletionNotice && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-300 bg-card p-4 text-sm text-blue-800 shadow-lg"
            >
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
        description={
          pendingDeleteTask
            ? `“${pendingDeleteTask.title}” will stay in Deleted History for 24 hours before permanent removal.`
            : ""
        }
        confirmLabel="Move to Deleted"
        isConfirming={Boolean(
          pendingDeleteTask && busyTaskIds.includes(pendingDeleteTask.id),
        )}
        onConfirm={confirmTaskDelete}
        onCancel={() => setPendingDeleteTask(null)}
      />

      {progressionCelebration && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/55 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setProgressionCelebration(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="progression-celebration-heading" className="progression-modal-card w-full max-w-md rounded-2xl border border-subtle bg-card p-6 text-center shadow-2xl">
            <p className="text-3xl" aria-hidden="true">{progressionCelebration.levelUp ? "✦" : "✧"}</p>
            <h2 id="progression-celebration-heading" className="mt-2 text-2xl font-bold text-primary">
              {progressionCelebration.levelUp ? `Level ${progressionCelebration.level}!` : "Achievement unlocked!"}
            </h2>
            <p className="mt-2 text-secondary">{progressionCelebration.rankTitle} · {progressionCelebration.totalXp.toLocaleString()} total XP</p>
            {progressionCelebration.newAchievements?.length > 0 && (
              <ul className="mt-4 space-y-2 text-sm text-primary">
                {progressionCelebration.newAchievements.map((achievement) => <li key={achievement.key} className="rounded-lg bg-surface p-3"><strong>{achievement.title}</strong><span className="ml-2 text-accent-amber">+{achievement.rewardXp} XP</span></li>)}
              </ul>
            )}
            <button type="button" autoFocus onClick={() => setProgressionCelebration(null)} className="mt-5 rounded-lg bg-accent-blue px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Continue</button>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={pendingBulkDelete}
        title={`Move ${selectedTaskIds.length} tasks to Deleted History?`}
        description="Selected tasks will stay in Deleted History for 24 hours before permanent removal."
        confirmLabel="Move selected to Deleted"
        isConfirming={isBulkBusy}
        onConfirm={() => runBulkAction("delete")}
        onCancel={() => setPendingBulkDelete(false)}
      />
    </div>
  );
}
