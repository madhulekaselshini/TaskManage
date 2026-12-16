"use client";

import Link from "next/link";
import { useState } from "react";
import { formatRecurrenceWeekdays } from "@/lib/task-recurrence";
import ProjectIcon, { getProjectColorInfo } from "./ProjectIcon";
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

const difficultyStyles = {
  EASY: "bg-emerald-50 text-emerald-800",
  MEDIUM: "bg-amber-50 text-amber-800",
  HARD: "bg-rose-50 text-rose-800",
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

const moodText = {
  1: "1/5 · Drained",
  2: "2/5 · Tough",
  3: "3/5 · Okay",
  4: "4/5 · Good",
  5: "5/5 · Great",
};

export default function TaskCard({
  task,
  today,
  projects = [],
  goals = [],
  isBulkSelectionMode = false,
  isSelected = false,
  onToggleSelect,
  onSave,
  onDelete,
  onToggleComplete,
  onStartFocus,
  isBusy,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [isReflecting, setIsReflecting] = useState(false);
  const [reflectNote, setReflectNote] = useState(task.note ?? "");
  const [reflectMood, setReflectMood] = useState(task.mood ?? null);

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

  const frequencyLabel =
    task.frequency === "CUSTOM"
      ? `Repeats ${formatRecurrenceWeekdays(task.recurrenceWeekdays) || "custom"}`
      : frequencyLabels[task.frequency];

  const projectColor = task.project
    ? getProjectColorInfo(task.project.color)
    : null;

  async function saveTask(changes) {
    const saved = await onSave(task.id, changes);
    if (saved) {
      setIsEditing(false);
    }
  }

  async function saveReflection(event) {
    event.preventDefault();
    const saved = await onSave(task.id, {
      note: reflectNote,
      mood: reflectMood,
    });
    if (saved) {
      setIsReflecting(false);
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
        projects={projects}
        goals={goals}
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
      className={`rounded-lg border border-l-4 bg-card p-4 transition ${
        isSelected ? "border-blue-500 ring-2 ring-blue-100" : "border-subtle"
      }`}
      style={{ borderLeftColor: priorityAccentColors[task.priority] }}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start gap-3">
            {isBulkSelectionMode && onToggleSelect && (
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggleSelect(task.id)}
                aria-label={`Select ${task.title}`}
                className="mt-1 size-4 shrink-0 cursor-pointer rounded border-subtle accent-blue-600"
              />
            )}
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
          </div>
          {task.description && (
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">
              {task.description}
            </p>
          )}
          <p className={`mt-3 text-sm ${isOverdue ? "font-semibold text-accent-red" : "text-slate-500"}`}>
            Due date: {formattedDueDate}{isOverdue ? " · Overdue" : ""}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[task.status]}`}>
              {statusLabels[task.status]}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${priorityStyles[task.priority]}`}>
              {task.priority.charAt(0) + task.priority.slice(1).toLowerCase()} priority
            </span>
            {frequencyLabel && (
              <span className="rounded-full bg-cyan-100 px-2.5 py-1 text-xs font-semibold text-cyan-800">
                {frequencyLabel}
              </span>
            )}
            {task.difficulty && (
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${difficultyStyles[task.difficulty]}`}>
                {task.difficulty.charAt(0) + task.difficulty.slice(1).toLowerCase()}
              </span>
            )}
            {task.targetValue !== null && task.targetValue !== undefined && (
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                Target: {task.targetValue}
                {task.unit ? ` ${task.unit}` : ""}
              </span>
            )}
            {task.archived && (
              <span className="rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700">
                Archived
              </span>
            )}
            {task.project && (
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${projectColor.badgeClass}`}>
                <ProjectIcon name={task.project.icon} className="size-3.5" />
                {task.project.title}
              </span>
            )}
            {task.goal && (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-800">
                Goal: {task.goal.title}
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

          {(task.mood || task.note) && !isReflecting && (
            <div className="mt-3 rounded-lg border border-subtle bg-surface px-3 py-2 text-xs text-secondary">
              {task.mood && (
                <span className="font-semibold text-primary">
                  Mood: {moodText[task.mood] ?? `${task.mood}/5`}
                </span>
              )}
              {task.mood && task.note && <span className="mx-1.5">·</span>}
              {task.note && <span>{task.note}</span>}
            </div>
          )}

          {isReflecting && (
            <form
              onSubmit={saveReflection}
              className="mt-3 space-y-2 rounded-lg border border-subtle bg-surface p-3"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-medium text-secondary">Mood:</span>
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={reflectMood === value}
                    onClick={() => setReflectMood(reflectMood === value ? null : value)}
                    className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                      reflectMood === value
                        ? "border-blue-500 bg-blue-600 text-white"
                        : "border-subtle bg-card text-secondary"
                    }`}
                  >
                    {value}
                  </button>
                ))}
              </div>
              <input
                type="text"
                maxLength={1000}
                value={reflectNote}
                onChange={(event) => setReflectNote(event.target.value)}
                placeholder="Add a short completion note..."
                className="w-full rounded-lg border border-subtle bg-card px-3 py-1.5 text-xs text-primary"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Save reflection
                </button>
                <button
                  type="button"
                  onClick={() => setIsReflecting(false)}
                  className="rounded-lg border border-subtle px-3 py-1 text-xs font-medium text-secondary hover:bg-card"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
        <div className="flex flex-wrap shrink-0 gap-2">
          {task.frequency !== "NONE" && (
            <Link
              href={`/tasks/${task.id}`}
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              Insights
            </Link>
          )}
          {onStartFocus && task.status !== "COMPLETED" && !task.archived && (
            <button
              type="button"
              onClick={() => onStartFocus(task)}
              disabled={isBusy}
              className="rounded-lg bg-accent-blue px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Focus
            </button>
          )}
          {task.status === "COMPLETED" && !isReflecting && (
            <button
              type="button"
              onClick={() => {
                setReflectNote(task.note ?? "");
                setReflectMood(task.mood ?? null);
                setIsReflecting(true);
              }}
              disabled={isBusy}
              className="rounded-lg border border-subtle px-3 py-2 text-xs font-medium text-secondary hover:bg-surface"
            >
              {task.note || task.mood ? "Edit note" : "Reflect"}
            </button>
          )}
          <button
            type="button"
            onClick={() => onSave(task.id, { archived: !task.archived })}
            disabled={isBusy}
            className="rounded-lg border border-subtle px-3 py-2 text-xs font-medium text-secondary hover:bg-surface"
          >
            {task.archived ? "Unarchive" : "Archive"}
          </button>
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
