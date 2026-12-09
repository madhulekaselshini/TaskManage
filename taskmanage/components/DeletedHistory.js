"use client";

import { useEffect, useMemo, useState } from "react";
import ConfirmDialog from "./ConfirmDialog";

async function readJsonResponse(response, fallback = "The request failed.") {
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
    throw new Error(data?.error || fallback);
  }

  return data;
}

function formatRemainingTime(expiresAt, now) {
  const remainingMinutes = Math.ceil(
    (new Date(expiresAt).getTime() - now) / 60_000,
  );
  if (remainingMinutes <= 0) {
    return "Expired";
  }

  const hours = Math.floor(remainingMinutes / 60);
  const minutes = remainingMinutes % 60;
  if (hours === 0) {
    return `Expires in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  }

  return minutes === 0
    ? `Expires in ${hours} ${hours === 1 ? "hour" : "hours"}`
    : `Expires in ${hours}h ${minutes}m`;
}

function formatDeletedAt(value, timeZone) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function DeletedHistory({ onRestore, timeZone }) {
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyTaskIds, setBusyTaskIds] = useState([]);
  const [pendingPermanentDelete, setPendingPermanentDelete] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const controller = new AbortController();

    async function loadDeletedTasks() {
      setIsLoading(true);
      setLoadError("");

      try {
        const response = await fetch("/api/tasks/deleted", {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await readJsonResponse(
          response,
          "Could not load Deleted History.",
        );
        if (!Array.isArray(data.tasks)) {
          throw new Error("The server returned an invalid Deleted History list.");
        }

        setTasks(data.tasks);
        setNow(Date.now());
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        setLoadError(
          error instanceof Error
            ? error.message
            : "Could not load Deleted History.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadDeletedTasks();
    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const visibleTasks = useMemo(
    () => tasks.filter((task) => new Date(task.expiresAt).getTime() > now),
    [now, tasks],
  );

  useEffect(() => {
    if (visibleTasks.length === 0) {
      return undefined;
    }

    const nextExpiry = Math.min(
      ...visibleTasks.map((task) => new Date(task.expiresAt).getTime()),
    );
    const timeoutId = window.setTimeout(() => {
      setNow(Date.now());
      setReloadKey((current) => current + 1);
    }, Math.max(0, nextExpiry - Date.now()));

    return () => window.clearTimeout(timeoutId);
  }, [visibleTasks]);

  async function restoreTask(task) {
    setActionError("");
    setNotice("");
    setBusyTaskIds((current) => [...current, task.id]);

    try {
      const response = await fetch(
        `/api/tasks/${encodeURIComponent(task.id)}/restore`,
        { method: "POST" },
      );
      const data = await readJsonResponse(response, "Could not restore this task.");
      onRestore(data.task);
      setTasks((current) => current.filter((item) => item.id !== task.id));
      setNotice(`"${task.title}" was restored.`);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not restore this task.",
      );
      if (error instanceof Error && error.message.includes("24-hour")) {
        setReloadKey((current) => current + 1);
      }
    } finally {
      setBusyTaskIds((current) => current.filter((id) => id !== task.id));
    }
  }

  function requestPermanentDelete(task) {
    setPendingPermanentDelete(task);
  }

  async function confirmPermanentDelete() {
    const task = pendingPermanentDelete;
    if (!task) return;
    setActionError("");
    setNotice("");
    setBusyTaskIds((current) => [...current, task.id]);

    try {
      const response = await fetch(
        `/api/tasks/${encodeURIComponent(task.id)}/permanent`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        await readJsonResponse(response, "Could not permanently delete this task.");
      }

      setTasks((current) => current.filter((item) => item.id !== task.id));
      setPendingPermanentDelete(null);
      setNotice(`"${task.title}" was permanently deleted.`);
    } catch (error) {
      setPendingPermanentDelete(null);
      setActionError(
        error instanceof Error
          ? error.message
          : "Could not permanently delete this task.",
      );
    } finally {
      setBusyTaskIds((current) => current.filter((id) => id !== task.id));
    }
  }

  return (
    <section aria-labelledby="deleted-history-heading" className="mt-8">
      <header className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm sm:p-6">
        <h2
          id="deleted-history-heading"
          className="text-xl font-semibold text-slate-900"
        >
          Deleted History
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Deleted tasks stay here for 24 hours. Restore them before they expire,
          or permanently delete them now.
        </p>
      </header>

      {isLoading ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-slate-200 bg-card px-6 py-10 text-center text-slate-600"
        >
          Loading Deleted History...
        </p>
      ) : loadError ? (
        <div className="mt-4 rounded-xl border border-red-200 bg-card px-6 py-8 text-center">
          <p role="alert" className="text-sm text-red-700">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => setReloadKey((current) => current + 1)}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Try again
          </button>
        </div>
      ) : visibleTasks.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-card px-6 py-10 text-center">
          <h3 className="font-semibold text-slate-900">
            No recently deleted tasks
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Deleted tasks will be available here for 24 hours.
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {visibleTasks.map((task) => {
            const isBusy = busyTaskIds.includes(task.id);

            return (
              <li
                key={task.id}
                className="rounded-xl border border-slate-200 bg-card p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold text-slate-900">
                      {task.title}
                    </h3>
                    {task.description && (
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-600">
                        {task.description}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-slate-500">
                    Deleted {formatDeletedAt(task.deletedAt, timeZone)}
                    </p>
                    <p
                      className="mt-1 text-sm font-semibold text-accent-amber"
                    >
                      {formatRemainingTime(task.expiresAt, now)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => restoreTask(task)}
                      className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => requestPermanentDelete(task)}
                      className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      Delete permanently
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {(actionError || notice) && (
        <div aria-live="polite" className="fixed right-4 bottom-24 left-4 z-50 space-y-2 md:bottom-4 md:left-auto md:w-full md:max-w-md">
          {actionError && (
            <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-card p-4 text-sm text-accent-red shadow-lg">
              <span>{actionError}</span>
              <button type="button" onClick={() => setActionError("")} aria-label="Dismiss error" className="font-semibold">×</button>
            </div>
          )}
          {notice && (
            <div role="status" className="flex items-start justify-between gap-3 rounded-xl border border-green-200 bg-card p-4 text-sm text-green-800 shadow-lg">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice("")} aria-label="Dismiss notice" className="font-semibold">×</button>
            </div>
          )}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(pendingPermanentDelete)}
        title="Permanently delete this task?"
        description={pendingPermanentDelete ? `“${pendingPermanentDelete.title}” will be permanently deleted and cannot be restored.` : ""}
        confirmLabel="Delete permanently"
        isConfirming={Boolean(pendingPermanentDelete && busyTaskIds.includes(pendingPermanentDelete.id))}
        onConfirm={confirmPermanentDelete}
        onCancel={() => setPendingPermanentDelete(null)}
      />
    </section>
  );
}
