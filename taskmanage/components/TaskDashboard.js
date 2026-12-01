"use client";

import { useEffect, useMemo, useState } from "react";
import Sidebar from "./Sidebar";
import StatCard from "./StatCard";
import TaskList from "./TaskList";
import TaskForm from "./TaskForm";

const viewTitles = {
  dashboard: "Dashboard",
  all: "My Tasks",
  PENDING: "Pending Tasks",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed Tasks",
};

function getTodayValue() {
  return new Date().toISOString().slice(0, 10);
}

async function readTaskResponse(response) {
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
    throw new Error(data?.error || "The task request failed.");
  }

  return data;
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : "The task request failed.";
}

export default function Home() {
  const [tasks, setTasks] = useState([]);
  const [activeView, setActiveView] = useState("dashboard");
  const [searchInput, setSearchInput] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [formVersion, setFormVersion] = useState(0);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const today = getTodayValue();

  useEffect(() => {
    const controller = new AbortController();

    async function loadTasks() {
      setIsLoading(true);
      setLoadError("");

      try {
        const response = await fetch("/api/tasks", {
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
  }, [reloadVersion]);

  const taskCounts = useMemo(
    () => ({
      total: tasks.length,
      pending: tasks.filter((task) => task.status === "PENDING").length,
      inProgress: tasks.filter((task) => task.status === "IN_PROGRESS").length,
      completed: tasks.filter((task) => task.status === "COMPLETED").length,
    }),
    [tasks],
  );

  const visibleTasks = useMemo(() => {
    const normalizedSearch = searchInput.trim().toLowerCase();

    return tasks.filter((task) => {
      const matchesView =
        activeView === "dashboard" ||
        activeView === "all" ||
        task.status === activeView;
      const matchesSearch =
        !normalizedSearch ||
        task.title.toLowerCase().includes(normalizedSearch) ||
        task.description.toLowerCase().includes(normalizedSearch);
      const matchesPriority =
        priorityFilter === "ALL" || task.priority === priorityFilter;

      return matchesView && matchesSearch && matchesPriority;
    });
  }, [tasks, activeView, searchInput, priorityFilter]);

  async function addTask(taskDetails) {
    setActionError("");
    setIsBusy(true);

    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(taskDetails),
      });
      const { task } = await readTaskResponse(response);
      setTasks((currentTasks) => [task, ...currentTasks]);
      setFormVersion((currentVersion) => currentVersion + 1);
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
    setIsBusy(true);

    try {
      const response = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      const { task } = await readTaskResponse(response);
      setTasks((currentTasks) =>
        currentTasks.map((currentTask) =>
          currentTask.id === task.id ? task : currentTask,
        ),
      );
      return true;
    } catch (error) {
      setActionError(getErrorMessage(error));
      return false;
    } finally {
      setIsBusy(false);
    }
  }

  async function deleteTask(id) {
    const task = tasks.find((item) => item.id === id);
    if (!task || !window.confirm(`Delete "${task.title}"? This cannot be undone.`)) {
      return;
    }

    setActionError("");
    setIsBusy(true);

    try {
      const response = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        await readTaskResponse(response);
      }

      setTasks((currentTasks) => currentTasks.filter((item) => item.id !== id));
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setIsBusy(false);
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

  return (
    <div className="min-h-screen bg-slate-100 md:flex">
      <Sidebar activeView={activeView} onNavigate={setActiveView} />

      <main id="main-content" className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-6xl">
          <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-medium text-blue-700">TaskManage</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                {viewTitles[activeView]}
              </h1>
              <p className="mt-2 text-slate-600">
                Keep your work organized and moving forward.
              </p>
            </div>
            {activeView === "dashboard" && (
              <button
                type="button"
                onClick={() => setActiveView("all")}
                className="self-start rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:self-auto"
              >
                Create a task
              </button>
            )}
          </header>

          {actionError && (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {actionError}
            </p>
          )}

          {activeView === "dashboard" ? (
            <section aria-label="Task statistics" className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Total tasks" value={taskCounts.total} accent="text-slate-900" />
              <StatCard label="Pending" value={taskCounts.pending} accent="text-amber-700" />
              <StatCard label="In progress" value={taskCounts.inProgress} accent="text-blue-700" />
              <StatCard label="Completed" value={taskCounts.completed} accent="text-emerald-700" />
            </section>
          ) : (
            <section aria-labelledby="create-task-heading" className="mt-8">
              <h2 id="create-task-heading" className="mb-3 text-lg font-semibold text-slate-900">
                Create a task
              </h2>
              <TaskForm
                key={formVersion}
                onSubmit={addTask}
                isSubmitting={isBusy}
              />
            </section>
          )}

          <section aria-labelledby="task-list-heading" className="mt-9">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 id="task-list-heading" className="text-xl font-semibold text-slate-900">
                  {activeView === "dashboard" ? "Recent tasks" : viewTitles[activeView]}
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
                  className="min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <label className="sr-only" htmlFor="priority-filter">Filter by priority</label>
                <select
                  id="priority-filter"
                  value={priorityFilter}
                  onChange={(event) => setPriorityFilter(event.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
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
              isBusy={isBusy}
              onSave={updateTask}
              onDelete={deleteTask}
            />
          </section>
        </div>
      </main>
    </div>
  );
}
