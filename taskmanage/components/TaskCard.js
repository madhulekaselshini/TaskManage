"use client";

import { useState } from "react";
import TaskForm from "./TaskForm";

const statusLabels = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
};

const statusStyles = {
  PENDING: "bg-amber-100 text-amber-800",
  IN_PROGRESS: "bg-blue-100 text-blue-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
};

const priorityStyles = {
  LOW: "bg-slate-100 text-slate-700",
  MEDIUM: "bg-violet-100 text-violet-800",
  HIGH: "bg-rose-100 text-rose-800",
};

const frequencyLabels = {
  DAILY: "Repeats daily",
  WEEKLY: "Repeats weekly",
  MONTHLY: "Repeats monthly",
};

const priorityAccentColors = {
  LOW: "var(--accent-green)",
  MEDIUM: "var(--accent-amber)",
  HIGH: "var(--accent-red)",
};

export default function TaskCard({
  task,
  today,
  onSave,
  onDelete,
  onToggleComplete,
  isBusy,
  showCelebration,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const isOverdue =
    task.dueDate && task.dueDate < today && task.status !== "COMPLETED";
  const formattedDueDate = task.dueDate
    ? new Date(`${task.dueDate}T12:00:00.000Z`).toLocaleDateString(undefined, {
        timeZone: "UTC",
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "Not set";

  async function saveTask(changes) {
    const saved = await onSave(task.id, changes);
    if (saved) {
      setIsEditing(false);
    }
  }

  async function toggleCompletion() {
    await onToggleComplete(task);
  }

  function changeStatus(event) {
    const nextStatus = event.target.value;
    if (nextStatus === "COMPLETED" && task.status !== "COMPLETED") {
      onToggleComplete(task);
      return;
    }
    onSave(task.id, { status: nextStatus });
  }

  if (isEditing) {
    return (
      <TaskForm
        key={task.id}
        initialTask={task}
        onSubmit={saveTask}
        onCancel={() => setIsEditing(false)}
        submitLabel="Save changes"
        idPrefix={`edit-${task.id}`}
        isSubmitting={isBusy}
      />
    );
  }

  return (
    <article
      className="rounded-lg border border-subtle border-l-4 bg-card p-4"
      style={{ borderLeftColor: priorityAccentColors[task.priority] }}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-start gap-3">
            <input
              type="checkbox"
              checked={task.status === "COMPLETED"}
              onChange={toggleCompletion}
              disabled={isBusy}
              aria-label={
                task.status === "COMPLETED"
                  ? `Reopen ${task.title}`
                  : `Mark ${task.title} as complete`
              }
              className="mt-1 size-5 shrink-0 cursor-pointer accent-emerald-600 disabled:cursor-not-allowed"
            />
            <h3
              className={`break-words text-lg font-semibold ${
                task.status === "COMPLETED"
                  ? "text-slate-500 line-through"
                  : "text-slate-900"
              }`}
            >
              {task.title}
            </h3>
            {isBusy && (
              <span role="status" className="text-xs font-medium text-muted">
                Saving…
              </span>
            )}
            {showCelebration && (
              <span
                role="status"
                className="task-completion-celebration shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-sm font-medium text-amber-800"
              >
                <span aria-hidden="true">🎉</span> Nice work!
              </span>
            )}
          </div>
          {task.description && (
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">
              {task.description}
            </p>
          )}
          <p className={`mt-3 text-sm ${isOverdue ? "font-semibold text-accent-red" : "text-slate-500"}`}>
            Due date: {formattedDueDate}{isOverdue ? " · Overdue" : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[task.status]}`}>
              {statusLabels[task.status]}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${priorityStyles[task.priority]}`}>
              {task.priority.charAt(0) + task.priority.slice(1).toLowerCase()} priority
            </span>
            {frequencyLabels[task.frequency] && (
              <span className="rounded-full bg-cyan-100 px-2.5 py-1 text-xs font-semibold text-cyan-800">
                {frequencyLabels[task.frequency]}
              </span>
            )}
            <label className="sr-only" htmlFor={`task-status-${task.id}`}>
              Quick status for {task.title}
            </label>
            <select
              id={`task-status-${task.id}`}
              value={task.status}
              onChange={changeStatus}
              disabled={isBusy}
              className="rounded-full border border-subtle bg-card px-2.5 py-1 text-xs font-medium text-secondary disabled:opacity-60"
            >
              <option value="PENDING">Pending</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            disabled={isBusy}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(task.id)}
            disabled={isBusy}
            className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      </div>
    </article>
  );
}
