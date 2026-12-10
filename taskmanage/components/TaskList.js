import TaskCard from "./TaskCard";

export default function TaskList({
  tasks,
  totalTasks,
  today,
  projects = [],
  goals = [],
  selectedTaskIds = [],
  onToggleSelect,
  hasActiveFilters,
  onClearFilters,
  isLoading,
  loadError,
  onRetry,
  busyTaskIds,
  onSave,
  onDelete,
  onToggleComplete,
  onStartFocus,
}) {
  if (isLoading) {
    return (
      <p role="status" className="mt-4 rounded-xl border border-slate-200 bg-card px-6 py-10 text-center text-slate-600">
        Loading your tasks...
      </p>
    );
  }

  if (loadError) {
    return (
      <div className="mt-4 rounded-xl border border-red-200 bg-card px-6 py-10 text-center">
        <p role="alert" className="text-sm text-red-700">{loadError}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Try again
        </button>
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-card px-6 py-10 text-center">
        <h3 className="font-semibold text-slate-900">
          {totalTasks === 0 ? "No tasks yet" : "No tasks match these filters"}
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          {totalTasks === 0
            ? "Create your first task to get started."
            : "Try another search or clear the selected filters."}
        </p>
        {totalTasks > 0 && hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-4 text-sm font-semibold text-blue-700 hover:text-blue-800"
          >
            Clear filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-3">
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          today={today}
          projects={projects}
          goals={goals}
          isSelected={selectedTaskIds.includes(task.id)}
          onToggleSelect={onToggleSelect}
          isBusy={busyTaskIds.includes(task.id)}
          onSave={onSave}
          onDelete={onDelete}
          onToggleComplete={onToggleComplete}
          onStartFocus={onStartFocus}
        />
      ))}
    </div>
  );
}
