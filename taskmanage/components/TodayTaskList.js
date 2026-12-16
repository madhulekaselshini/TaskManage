"use client";

const priorityColors = {
  LOW: "var(--accent-green)",
  MEDIUM: "var(--accent-amber)",
  HIGH: "var(--accent-red)",
};

function formatDueLabel(dueDate, today) {
  if (dueDate === today) return "Due today";
  const daysLate = Math.round(
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${dueDate}T00:00:00Z`)) /
      86_400_000,
  );
  return `${daysLate} ${daysLate === 1 ? "day" : "days"} overdue`;
}

export default function TodayTaskList({
  tasks,
  today,
  isLoading,
  isFocusInfoLoaded,
  hasActiveFocusSession,
  busyTaskIds,
  onToggleComplete,
  onSnooze,
  onEdit,
  onStartFocus,
}) {
  const todayTasks = tasks
    .filter(
      (task) =>
        !task.archived &&
        task.dueDate &&
        task.dueDate <= today &&
        (task.dueDate === today || task.status !== "COMPLETED"),
    )
    .sort((first, second) => first.dueDate.localeCompare(second.dueDate));

  return (
    <section aria-labelledby="today-task-list-heading" className="mt-7">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 id="today-task-list-heading" className="text-xl font-bold text-primary">
            Today &amp; Overdue
          </h2>
          <p className="mt-1 text-sm text-secondary">Your due tasks, ready for a quick check-in.</p>
        </div>
        <span className="rounded-full bg-muted-surface px-3 py-1 text-xs font-semibold text-secondary">
          {todayTasks.length} {todayTasks.length === 1 ? "task" : "tasks"}
        </span>
      </div>

      {isLoading ? (
        <p role="status" className="rounded-xl border border-subtle bg-card px-5 py-8 text-center text-sm text-secondary">
          Loading today&apos;s tasks…
        </p>
      ) : todayTasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-subtle bg-card px-5 py-8 text-center">
          <p className="font-semibold text-primary">You do not have any tasks for due today</p>
          <p className="mt-1 text-sm text-secondary">You&apos;re clear for now. Add a task whenever you&apos;re ready.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {todayTasks.map((task) => {
            const isBusy = busyTaskIds.includes(task.id);
            const isCompleted = task.status === "COMPLETED";
            return (
              <li
                key={task.id}
                className="rounded-lg border border-subtle border-l-4 bg-card p-4"
                style={{ borderLeftColor: priorityColors[task.priority] }}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <input
                      type="checkbox"
                      checked={isCompleted}
                      disabled={isBusy}
                      onChange={() => onToggleComplete(task)}
                      aria-label={isCompleted ? `Reopen ${task.title}` : `Complete ${task.title}`}
                      className="mt-1 size-5 shrink-0 accent-emerald-600"
                    />
                    <div className="min-w-0">
                      <h3 className={`break-words font-semibold ${isCompleted ? "text-muted line-through" : "text-primary"}`}>
                        {task.title}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                        <span className={`rounded-full px-2 py-0.5 font-semibold ${isCompleted ? "bg-green-100 text-green-800" : "bg-blue-100 text-blue-800"}`}>
                          {isCompleted ? "Completed" : task.status === "IN_PROGRESS" ? "In progress" : "Pending"}
                        </span>
                        <span className="text-secondary">
                          {formatDueLabel(task.dueDate, today)}
                        </span>
                        {isBusy && <span role="status" className="font-medium text-muted">Saving…</span>}
                      </div>
                    </div>
                  </div>

                  {!isCompleted && (
                    <div className="flex flex-wrap gap-2 pl-8 sm:shrink-0 sm:pl-0">
                      <button
                        type="button"
                        disabled={isBusy || !isFocusInfoLoaded}
                        onClick={() => onStartFocus(task)}
                        className="rounded-lg bg-accent-blue px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                      >
                        {!isFocusInfoLoaded
                          ? "Checking focus…"
                          : hasActiveFocusSession
                            ? "Open Focus"
                            : "Start Focus"}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onSnooze(task)}
                        className="rounded-lg border border-subtle px-3 py-2 text-xs font-semibold text-secondary hover:bg-surface disabled:opacity-60"
                      >
                        Snooze to tomorrow
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onEdit(task)}
                        className="rounded-lg border border-subtle px-3 py-2 text-xs font-semibold text-secondary hover:bg-surface disabled:opacity-60"
                      >
                        Edit
                      </button>
                    </div>
                  )}
                  {isCompleted && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onEdit(task)}
                      className="ml-8 rounded-lg border border-subtle px-3 py-2 text-xs font-semibold text-secondary hover:bg-surface disabled:opacity-60 sm:ml-0"
                    >
                      Edit
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
