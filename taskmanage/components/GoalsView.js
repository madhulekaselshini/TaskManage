"use client";

import { useMemo, useState } from "react";
import { GOAL_STATUSES, PROJECT_COLORS } from "@/lib/project-goals";
import ConfirmDialog from "./ConfirmDialog";
import { getProjectColorInfo } from "./ProjectIcon";

const emptyGoal = {
  title: "",
  outcomeDescription: "",
  targetDate: "",
  status: "ACTIVE",
  color: "violet",
  projectIds: [],
  taskIds: [],
};

const statusBadgeStyles = {
  ACTIVE: "bg-blue-100 text-blue-800",
  ACHIEVED: "bg-emerald-100 text-emerald-800",
  PAUSED: "bg-amber-100 text-amber-800",
};

function GoalForm({
  initialGoal = emptyGoal,
  allProjects = [],
  allTasks = [],
  onSubmit,
  onCancel,
  isSaving,
  submitLabel = "Create goal",
}) {
  const [form, setForm] = useState({
    title: initialGoal.title ?? "",
    outcomeDescription: initialGoal.outcomeDescription ?? "",
    targetDate: initialGoal.targetDate ?? "",
    status: initialGoal.status ?? "ACTIVE",
    color: initialGoal.color ?? "violet",
    projectIds: initialGoal.projects
      ? initialGoal.projects.map((p) => p.id)
      : initialGoal.projectIds ?? [],
    taskIds: initialGoal.tasks
      ? initialGoal.tasks.map((t) => t.id)
      : initialGoal.taskIds ?? [],
  });
  const [error, setError] = useState("");

  function toggleSelection(field, id) {
    setForm((current) => {
      const exists = current[field].includes(id);
      return {
        ...current,
        [field]: exists
          ? current[field].filter((item) => item !== id)
          : [...current[field], id],
      };
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) {
      setError("Enter a goal title.");
      return;
    }
    setError("");
    await onSubmit({
      ...form,
      title,
    });
  }

  const selectableTasks = allTasks.filter((task) => !task.archived);

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-subtle bg-card p-5 shadow-sm"
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm font-medium text-secondary">
            Goal title *
          </label>
          <input
            type="text"
            maxLength={120}
            required
            value={form.title}
            onChange={(e) => setForm((c) => ({ ...c, title: e.target.value }))}
            placeholder="e.g. Launch Full-Stack Portfolio"
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-secondary">
            Status
          </label>
          <select
            value={form.status}
            onChange={(e) => setForm((c) => ({ ...c, status: e.target.value }))}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
          >
            {GOAL_STATUSES.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-secondary">
          Outcome description <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          rows={2}
          maxLength={1500}
          value={form.outcomeDescription}
          onChange={(e) =>
            setForm((c) => ({ ...c, outcomeDescription: e.target.value }))
          }
          placeholder="What measurable outcome defines success?"
          className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-secondary">
            Target date <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            type="date"
            value={form.targetDate}
            onChange={(e) => setForm((c) => ({ ...c, targetDate: e.target.value }))}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
          />
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-secondary">
            Accent color
          </p>
          <div className="flex flex-wrap gap-2">
            {PROJECT_COLORS.map((color) => (
              <button
                key={color.value}
                type="button"
                aria-label={`Color ${color.label}`}
                aria-pressed={form.color === color.value}
                onClick={() => setForm((c) => ({ ...c, color: color.value }))}
                className={`flex size-8 items-center justify-center rounded-full border-2 ${
                  form.color === color.value
                    ? "border-slate-900 ring-2 ring-blue-300"
                    : "border-transparent"
                }`}
              >
                <span className={`size-6 rounded-full ${color.swatchClass}`} />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-subtle bg-surface p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-secondary">
            Link Projects / Challenges
          </p>
          {allProjects.length === 0 ? (
            <p className="text-xs text-muted">No projects created yet.</p>
          ) : (
            <div className="max-h-36 space-y-1.5 overflow-y-auto">
              {allProjects.map((project) => (
                <label
                  key={project.id}
                  className="flex items-center gap-2 text-xs text-primary"
                >
                  <input
                    type="checkbox"
                    checked={form.projectIds.includes(project.id)}
                    onChange={() => toggleSelection("projectIds", project.id)}
                    className="size-4 accent-blue-600"
                  />
                  <span className="truncate">{project.title}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-subtle bg-surface p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-secondary">
            Link Tasks directly
          </p>
          {selectableTasks.length === 0 ? (
            <p className="text-xs text-muted">No active tasks available.</p>
          ) : (
            <div className="max-h-36 space-y-1.5 overflow-y-auto">
              {selectableTasks.map((task) => (
                <label
                  key={task.id}
                  className="flex items-center gap-2 text-xs text-primary"
                >
                  <input
                    type="checkbox"
                    checked={form.taskIds.includes(task.id)}
                    onChange={() => toggleSelection("taskIds", task.id)}
                    className="size-4 accent-blue-600"
                  />
                  <span className="truncate">{task.title}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {isSaving ? "Saving..." : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-subtle px-4 py-2 text-sm font-medium text-secondary hover:bg-surface"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export default function GoalsView({
  goals = [],
  projects = [],
  tasks = [],
  isLoading,
  loadError,
  onRetry,
  onGoalsChanged,
}) {
  const [isCreating, setIsCreating] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isSaving, setIsSaving] = useState(false);
  const [actionError, setActionError] = useState("");

  const filteredGoals = useMemo(
    () =>
      goals.filter(
        (goal) => statusFilter === "ALL" || goal.status === statusFilter,
      ),
    [goals, statusFilter],
  );

  async function createGoal(payload) {
    setIsSaving(true);
    setActionError("");
    try {
      const response = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Could not create goal.");
      }
      setIsCreating(false);
      await onGoalsChanged();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not create goal.");
    } finally {
      setIsSaving(false);
    }
  }

  async function updateGoal(id, payload) {
    setIsSaving(true);
    setActionError("");
    try {
      const response = await fetch(`/api/goals/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Could not update goal.");
      }
      setEditingGoalId(null);
      await onGoalsChanged();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not update goal.");
    } finally {
      setIsSaving(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setIsSaving(true);
    setActionError("");
    try {
      const response = await fetch(
        `/api/goals/${encodeURIComponent(pendingDelete.id)}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Could not delete goal.");
      }
      setPendingDelete(null);
      await onGoalsChanged();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not delete goal.");
      setPendingDelete(null);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section aria-labelledby="goals-heading" className="mt-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="goals-heading" className="text-xl font-semibold text-primary">
            Long-Term Goals
          </h2>
          <p className="mt-1 text-sm text-secondary">
            Define high-level outcomes and connect supporting projects and tasks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter goals by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
          >
            <option value="ALL">All statuses</option>
            {GOAL_STATUSES.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setEditingGoalId(null);
              setIsCreating((open) => !open);
            }}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {isCreating ? "Close form" : "+ New Goal"}
          </button>
        </div>
      </div>

      {actionError && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {actionError}
        </p>
      )}

      {isCreating && (
        <GoalForm
          allProjects={projects}
          allTasks={tasks}
          onSubmit={createGoal}
          onCancel={() => setIsCreating(false)}
          isSaving={isSaving}
          submitLabel="Create goal"
        />
      )}

      {isLoading ? (
        <p role="status" className="rounded-xl border border-subtle bg-card p-8 text-center text-sm text-secondary">
          Loading goals...
        </p>
      ) : loadError ? (
        <div className="rounded-xl border border-red-200 bg-card p-6 text-center">
          <p role="alert" className="text-sm text-red-700">{loadError}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-lg border border-subtle px-3 py-2 text-sm font-medium text-secondary hover:bg-surface"
          >
            Try again
          </button>
        </div>
      ) : filteredGoals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-subtle bg-card p-10 text-center">
          <h3 className="font-semibold text-primary">No long-term goals yet</h3>
          <p className="mt-1 text-sm text-secondary">
            Create a goal with an outcome description and link your projects or tasks to track progress.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {filteredGoals.map((goal) => {
            if (editingGoalId === goal.id) {
              return (
                <div key={goal.id} className="lg:col-span-2">
                  <GoalForm
                    initialGoal={goal}
                    allProjects={projects}
                    allTasks={tasks}
                    onSubmit={(payload) => updateGoal(goal.id, payload)}
                    onCancel={() => setEditingGoalId(null)}
                    isSaving={isSaving}
                    submitLabel="Save goal"
                  />
                </div>
              );
            }

            const colorInfo = getProjectColorInfo(goal.color);
            const progress = goal.progress;

            return (
              <article
                key={goal.id}
                className={`flex flex-col justify-between rounded-2xl border border-subtle border-l-4 bg-card p-5 shadow-sm ${colorInfo.borderClass}`}
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold text-primary">
                          {goal.title}
                        </h3>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeStyles[goal.status]}`}>
                          {goal.status.charAt(0) + goal.status.slice(1).toLowerCase()}
                        </span>
                      </div>
                      {goal.targetDate && (
                        <p className="mt-1 text-xs text-muted">
                          Target date: {goal.targetDate}
                        </p>
                      )}
                    </div>
                  </div>

                  {goal.outcomeDescription && (
                    <p className="mt-3 text-sm text-secondary">
                      {goal.outcomeDescription}
                    </p>
                  )}

                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                      <span className="text-secondary">
                        {progress.linkedProjectsCount} projects · {progress.completedTasksCount}/{progress.linkedTasksCount} tasks
                      </span>
                      <span className="tabular-nums text-primary">
                        {progress.weightedCompletionPct}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted-surface">
                      <div
                        className={`h-full rounded-full transition-all ${colorInfo.swatchClass}`}
                        style={{ width: `${progress.weightedCompletionPct}%` }}
                      />
                    </div>
                  </div>

                  {(goal.projects.length > 0 || goal.tasks.length > 0) && (
                    <div className="mt-4 space-y-2 border-t border-subtle pt-3 text-xs">
                      {goal.projects.length > 0 && (
                        <div>
                          <p className="mb-1 font-semibold text-secondary">
                            Linked projects
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {goal.projects.map((proj) => (
                              <span
                                key={proj.id}
                                className="rounded-full bg-surface px-2.5 py-1 font-medium text-primary"
                              >
                                {proj.title} ({proj.progress.weightedCompletionPct}%)
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {goal.tasks.length > 0 && (
                        <div>
                          <p className="mb-1 font-semibold text-secondary">
                            Directly linked tasks
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {goal.tasks.map((task) => (
                              <span
                                key={task.id}
                                className={`rounded-full px-2.5 py-1 font-medium ${
                                  task.status === "COMPLETED"
                                    ? "bg-emerald-50 text-emerald-800 line-through"
                                    : "bg-surface text-primary"
                                }`}
                              >
                                {task.title}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-subtle pt-3">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      updateGoal(goal.id, {
                        status: goal.status === "ACHIEVED" ? "ACTIVE" : "ACHIEVED",
                      })
                    }
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    {goal.status === "ACHIEVED" ? "Reopen goal" : "Mark achieved"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingGoalId(goal.id)}
                    className="rounded-lg border border-subtle px-3 py-1.5 text-xs font-medium text-secondary hover:bg-surface"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setPendingDelete(goal)}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete goal?"
        description={
          pendingDelete
            ? `“${pendingDelete.title}” will be deleted. Linked projects and tasks will remain intact.`
            : ""
        }
        confirmLabel="Delete goal"
        isConfirming={isSaving}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </section>
  );
}
