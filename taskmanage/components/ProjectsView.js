"use client";

import { useMemo, useState } from "react";
import {
  MILESTONE_PERCENTS,
  PROJECT_COLORS,
  PROJECT_ICONS,
  PROJECT_KINDS,
} from "@/lib/project-goals";
import ConfirmDialog from "./ConfirmDialog";
import ProjectIcon, { getProjectColorInfo } from "./ProjectIcon";

function formatDurationMinutes(seconds) {
  const mins = Math.round((seconds || 0) / 60);
  if (mins < 60) return `${mins}m focused`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hours}h ${rem}m focused` : `${hours}h focused`;
}

const emptyForm = {
  title: "",
  description: "",
  kind: "PROJECT",
  startDate: "",
  endDate: "",
  targetCompletionPct: 100,
  color: "blue",
  icon: "folder",
  goalId: "",
};

function ProjectForm({
  initialProject = emptyForm,
  goals = [],
  onSubmit,
  onCancel,
  isSaving,
  submitLabel = "Create",
}) {
  const [form, setForm] = useState({
    title: initialProject.title ?? "",
    description: initialProject.description ?? "",
    kind: initialProject.kind ?? "PROJECT",
    startDate: initialProject.startDate ?? "",
    endDate: initialProject.endDate ?? "",
    targetCompletionPct: initialProject.targetCompletionPct ?? 100,
    color: initialProject.color ?? "blue",
    icon: initialProject.icon ?? "folder",
    goalId: initialProject.goalId ?? "",
  });
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) {
      setError("Enter a project or challenge title.");
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setError("End date must be on or after the start date.");
      return;
    }
    const pct = Number(form.targetCompletionPct);
    if (!Number.isInteger(pct) || pct < 1 || pct > 100) {
      setError("Target completion threshold must be between 1 and 100%.");
      return;
    }
    setError("");
    await onSubmit({
      ...form,
      title,
      targetCompletionPct: pct,
      goalId: form.goalId || null,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-subtle bg-card p-5 shadow-sm"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-secondary">
            Title *
          </label>
          <input
            type="text"
            maxLength={120}
            required
            value={form.title}
            onChange={(e) => setForm((c) => ({ ...c, title: e.target.value }))}
            placeholder="e.g. 30-Day Writing Challenge"
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-secondary">
            Type
          </label>
          <select
            value={form.kind}
            onChange={(e) => setForm((c) => ({ ...c, kind: e.target.value }))}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
          >
            {PROJECT_KINDS.map((kind) => (
              <option key={kind.value} value={kind.value}>
                {kind.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-secondary">
          Description <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          rows={2}
          maxLength={1000}
          value={form.description}
          onChange={(e) => setForm((c) => ({ ...c, description: e.target.value }))}
          placeholder="Scope, rules, or definition of success"
          className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-secondary">
            Start date
          </label>
          <input
            type="date"
            value={form.startDate}
            onChange={(e) => setForm((c) => ({ ...c, startDate: e.target.value }))}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-secondary">
            End date
          </label>
          <input
            type="date"
            value={form.endDate}
            onChange={(e) => setForm((c) => ({ ...c, endDate: e.target.value }))}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-secondary">
            Target threshold (%)
          </label>
          <input
            type="number"
            min={1}
            max={100}
            value={form.targetCompletionPct}
            onChange={(e) =>
              setForm((c) => ({ ...c, targetCompletionPct: e.target.value }))
            }
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-secondary">
            Linked Goal
          </label>
          <select
            value={form.goalId}
            onChange={(e) => setForm((c) => ({ ...c, goalId: e.target.value }))}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
          >
            <option value="">No goal</option>
            {goals.map((goal) => (
              <option key={goal.id} value={goal.id}>
                {goal.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-secondary">
            Color
          </p>
          <div className="flex flex-wrap gap-2">
            {PROJECT_COLORS.map((color) => (
              <button
                key={color.value}
                type="button"
                aria-label={`Color ${color.label}`}
                aria-pressed={form.color === color.value}
                onClick={() => setForm((c) => ({ ...c, color: color.value }))}
                className={`flex size-8 items-center justify-center rounded-full border-2 transition ${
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
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-secondary">
            Icon
          </p>
          <div className="flex flex-wrap gap-2">
            {PROJECT_ICONS.map((icon) => {
              const active = form.icon === icon.value;
              return (
                <button
                  key={icon.value}
                  type="button"
                  aria-label={`Icon ${icon.label}`}
                  aria-pressed={active}
                  onClick={() => setForm((c) => ({ ...c, icon: icon.value }))}
                  className={`flex size-9 items-center justify-center rounded-lg border transition ${
                    active
                      ? "border-blue-500 bg-blue-600 text-white"
                      : "border-subtle bg-surface text-secondary hover:bg-card"
                  }`}
                >
                  <ProjectIcon name={icon.value} className="size-4" />
                </button>
              );
            })}
          </div>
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

export default function ProjectsView({
  projects = [],
  goals = [],
  isLoading,
  loadError,
  onRetry,
  onProjectsChanged,
  onToggleTaskComplete,
  onCreateTaskInProject,
  onStartFocusForProject,
  onOpenProjectTasks,
}) {
  const [isCreating, setIsCreating] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [kindFilter, setKindFilter] = useState("ALL");
  const [archiveFilter, setArchiveFilter] = useState("active");
  const [isSaving, setIsSaving] = useState(false);
  const [actionError, setActionError] = useState("");

  const filteredProjects = useMemo(
    () =>
      projects.filter((project) => {
        const matchesArchive =
          archiveFilter === "all" ||
          (archiveFilter === "active" ? !project.archived : project.archived);
        const matchesKind =
          kindFilter === "ALL" || project.kind === kindFilter;
        return matchesArchive && matchesKind;
      }),
    [projects, archiveFilter, kindFilter],
  );

  async function createProject(payload) {
    setIsSaving(true);
    setActionError("");
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Could not create project.");
      }
      setIsCreating(false);
      await onProjectsChanged();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not create project.");
    } finally {
      setIsSaving(false);
    }
  }

  async function updateProject(id, payload) {
    setIsSaving(true);
    setActionError("");
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Could not update project.");
      }
      setEditingProjectId(null);
      await onProjectsChanged();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not update project.");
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
        `/api/projects/${encodeURIComponent(pendingDelete.id)}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Could not delete project.");
      }
      setPendingDelete(null);
      await onProjectsChanged();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not delete project.");
      setPendingDelete(null);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section aria-labelledby="projects-heading" className="mt-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="projects-heading" className="text-xl font-semibold text-primary">
            Projects &amp; Challenges
          </h2>
          <p className="mt-1 text-sm text-secondary">
            Track time-boxed initiatives with difficulty-weighted scores and 25/50/75/100% milestones.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by type"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
          >
            <option value="ALL">All types</option>
            <option value="PROJECT">Projects</option>
            <option value="CHALLENGE">Challenges</option>
          </select>
          <select
            aria-label="Filter by archive status"
            value={archiveFilter}
            onChange={(e) => setArchiveFilter(e.target.value)}
            className="rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
          >
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">All</option>
          </select>
          <button
            type="button"
            onClick={() => {
              setEditingProjectId(null);
              setIsCreating((open) => !open);
            }}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {isCreating ? "Close form" : "+ New Project / Challenge"}
          </button>
        </div>
      </div>

      {actionError && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {actionError}
        </p>
      )}

      {isCreating && (
        <ProjectForm
          goals={goals}
          onSubmit={createProject}
          onCancel={() => setIsCreating(false)}
          isSaving={isSaving}
          submitLabel="Create project"
        />
      )}

      {isLoading ? (
        <p role="status" className="rounded-xl border border-subtle bg-card p-8 text-center text-sm text-secondary">
          Loading projects...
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
      ) : filteredProjects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-subtle bg-card p-10 text-center">
          <h3 className="font-semibold text-primary">No projects or challenges here</h3>
          <p className="mt-1 text-sm text-secondary">
            Create a Project or time-boxed Challenge to track weighted progress across tasks.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {filteredProjects.map((project) => {
            if (editingProjectId === project.id) {
              return (
                <div key={project.id} className="lg:col-span-2">
                  <ProjectForm
                    initialProject={project}
                    goals={goals}
                    onSubmit={(payload) => updateProject(project.id, payload)}
                    onCancel={() => setEditingProjectId(null)}
                    isSaving={isSaving}
                    submitLabel="Save project"
                  />
                </div>
              );
            }

            const colorInfo = getProjectColorInfo(project.color);
            const progress = project.progress;
            const visibleTasks = (project.tasks ?? []).filter((t) => !t.archived);

            return (
              <article
                key={project.id}
                className={`flex flex-col justify-between rounded-2xl border border-subtle border-t-4 bg-card p-5 shadow-sm ${colorInfo.borderClass}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${colorInfo.badgeClass}`}>
                        <ProjectIcon name={project.icon} className="size-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-lg font-semibold text-primary">
                            {project.title}
                          </h3>
                          <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-secondary">
                            {project.kind === "CHALLENGE" ? "Challenge" : "Project"}
                          </span>
                          {project.archived && (
                            <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                              Archived
                            </span>
                          )}
                        </div>
                        {(project.startDate || project.endDate) && (
                          <p className="mt-0.5 text-xs text-muted">
                            {project.startDate || "Start"} → {project.endDate || "Open"}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {project.description && (
                    <p className="mt-3 text-sm text-secondary">{project.description}</p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    {project.goal && (
                      <span className="rounded-full bg-violet-100 px-2.5 py-1 font-semibold text-violet-800">
                        Goal: {project.goal.title}
                      </span>
                    )}
                    <span className="rounded-full bg-surface px-2.5 py-1 font-medium text-secondary">
                      {progress.completedTasks}/{progress.totalTasks} tasks
                    </span>
                    <span className="rounded-full bg-surface px-2.5 py-1 font-medium text-secondary">
                      Target: {progress.targetCompletionPct}%
                    </span>
                    {progress.meetsTarget && (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-800">
                        Target reached
                      </span>
                    )}
                    {project.completedFocusSeconds > 0 && (
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 font-medium text-blue-800">
                        {formatDurationMinutes(project.completedFocusSeconds)}
                      </span>
                    )}
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                      <span className="text-secondary">
                        Weighted score (Easy 1× · Med 2× · Hard 3×)
                      </span>
                      <span className="tabular-nums text-primary">
                        {progress.weightedCompletionPct}%
                      </span>
                    </div>
                    <div className="relative h-3 w-full overflow-hidden rounded-full bg-muted-surface">
                      <div
                        className={`h-full rounded-full transition-all ${colorInfo.swatchClass}`}
                        style={{ width: `${progress.weightedCompletionPct}%` }}
                      />
                      {progress.targetCompletionPct < 100 && (
                        <div
                          title={`Target threshold: ${progress.targetCompletionPct}%`}
                          className="absolute inset-y-0 w-0.5 bg-slate-900/70"
                          style={{ left: `${progress.targetCompletionPct}%` }}
                        />
                      )}
                    </div>
                    <div className="mt-2 grid grid-cols-4 gap-1.5">
                      {MILESTONE_PERCENTS.map((percent) => {
                        const milestone = progress.milestones.find(
                          (m) => m.percent === percent,
                        );
                        const reached = Boolean(milestone?.reached);
                        return (
                          <div
                            key={percent}
                            className={`rounded-md border px-2 py-1 text-center text-[11px] font-semibold ${
                              reached
                                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                                : "border-subtle bg-surface text-muted"
                            }`}
                          >
                            {reached ? "✓ " : ""}
                            {percent}%
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {visibleTasks.length > 0 && (
                    <ul className="mt-4 space-y-1.5 border-t border-subtle pt-3">
                      {visibleTasks.slice(0, 4).map((task) => (
                        <li
                          key={task.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <label className="flex min-w-0 items-center gap-2">
                            <input
                              type="checkbox"
                              checked={task.status === "COMPLETED"}
                              onChange={() => onToggleTaskComplete(task)}
                              className="size-4 accent-emerald-600"
                            />
                            <span
                              className={`truncate ${
                                task.status === "COMPLETED"
                                  ? "text-muted line-through"
                                  : "text-primary"
                              }`}
                            >
                              {task.title}
                            </span>
                          </label>
                          {task.difficulty && (
                            <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-secondary">
                              {task.difficulty}
                            </span>
                          )}
                        </li>
                      ))}
                      {visibleTasks.length > 4 && (
                        <li>
                          <button
                            type="button"
                            onClick={() => onOpenProjectTasks(project.id)}
                            className="text-xs font-semibold text-accent-blue hover:underline"
                          >
                            View all {visibleTasks.length} tasks →
                          </button>
                        </li>
                      )}
                    </ul>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-subtle pt-3">
                  <button
                    type="button"
                    onClick={() => onCreateTaskInProject(project)}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    + Add task
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartFocusForProject(project)}
                    className="rounded-lg border border-subtle px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-surface"
                  >
                    Start Focus
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingProjectId(project.id)}
                    className="rounded-lg border border-subtle px-3 py-1.5 text-xs font-medium text-secondary hover:bg-surface"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      updateProject(project.id, { archived: !project.archived })
                    }
                    className="rounded-lg border border-subtle px-3 py-1.5 text-xs font-medium text-secondary hover:bg-surface"
                  >
                    {project.archived ? "Unarchive" : "Archive"}
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setPendingDelete(project)}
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
        title="Delete project?"
        description={
          pendingDelete
            ? `“${pendingDelete.title}” will be deleted. Its tasks and focus sessions will remain in your workspace without a project link.`
            : ""
        }
        confirmLabel="Delete project"
        isConfirming={isSaving}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </section>
  );
}
