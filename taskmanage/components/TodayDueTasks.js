"use client";

import { getTasksDueToday } from "@/lib/task-organization";
import TaskCard from "./TaskCard";

/**
 * Displays tasks due on the current local calendar date at the top of the
 * Tasks view, or an explicit empty message when none are due today.
 */
export default function TodayDueTasks({
  tasks,
  today,
  projects = [],
  goals = [],
  isLoading,
  loadError,
  busyTaskIds,
  onSave,
  onDelete,
  onToggleComplete,
  onStartFocus,
}) {
  const dueTodayTasks = getTasksDueToday(tasks, today);

  return (
    <section aria-labelledby="due-today-tasks-heading" className="mt-6 space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="due-today-tasks-heading" className="text-xl font-semibold text-primary">
            Today&apos;s tasks
          </h2>
          <p className="mt-0.5 text-sm text-secondary">
            Tasks due for the current day.
          </p>
        </div>
        <span className="rounded-full bg-muted-surface px-3 py-1 text-xs font-semibold text-secondary">
          {dueTodayTasks.length} {dueTodayTasks.length === 1 ? "task" : "tasks"}
        </span>
      </div>

      {isLoading ? (
        <p
          role="status"
          className="rounded-xl border border-subtle bg-card px-5 py-8 text-center text-sm text-secondary"
        >
          Loading today&apos;s tasks…
        </p>
      ) : loadError ? null : dueTodayTasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-subtle bg-card px-5 py-8 text-center">
          <p className="font-semibold text-primary">
            You do not have any tasks for due today
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {dueTodayTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              today={today}
              projects={projects}
              goals={goals}
              isBusy={busyTaskIds.includes(task.id)}
              onSave={onSave}
              onDelete={onDelete}
              onToggleComplete={onToggleComplete}
              onStartFocus={onStartFocus}
            />
          ))}
        </div>
      )}
    </section>
  );
}
