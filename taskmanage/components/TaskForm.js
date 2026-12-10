"use client";

import { useState } from "react";
import { WEEKDAY_OPTIONS } from "@/lib/task-recurrence";

const emptyTask = {
  title: "",
  description: "",
  status: "PENDING",
  priority: "MEDIUM",
  frequency: "NONE",
  recurrenceWeekdays: [],
  dueDate: "",
  difficulty: "",
  targetValue: "",
  unit: "",
  projectId: "",
  goalId: "",
  note: "",
  mood: null,
};

const moodChoices = [
  { value: 1, label: "1 · Drained" },
  { value: 2, label: "2 · Tough" },
  { value: 3, label: "3 · Okay" },
  { value: 4, label: "4 · Good" },
  { value: 5, label: "5 · Great" },
];

export default function TaskForm({
  initialTask = emptyTask,
  projects = [],
  goals = [],
  onSubmit,
  onCancel,
  submitLabel = "Add task",
  idPrefix = "create-task",
  isSubmitting = false,
  autoFocusTitle = false,
}) {
  const [form, setForm] = useState({
    title: initialTask.title ?? "",
    description: initialTask.description ?? "",
    status: initialTask.status ?? "PENDING",
    priority: initialTask.priority ?? "MEDIUM",
    frequency: initialTask.frequency ?? "NONE",
    recurrenceWeekdays: Array.isArray(initialTask.recurrenceWeekdays)
      ? initialTask.recurrenceWeekdays
      : [],
    dueDate: initialTask.dueDate ?? "",
    difficulty: initialTask.difficulty ?? "",
    targetValue:
      initialTask.targetValue !== null && initialTask.targetValue !== undefined
        ? String(initialTask.targetValue)
        : "",
    unit: initialTask.unit ?? "",
    projectId: initialTask.projectId ?? "",
    goalId: initialTask.goalId ?? "",
    note: initialTask.note ?? "",
    mood: initialTask.mood ?? null,
  });
  const [showReflection, setShowReflection] = useState(
    Boolean(
      initialTask.status === "COMPLETED" ||
        initialTask.note ||
        initialTask.mood,
    ),
  );
  const [error, setError] = useState("");
  const [weekdayError, setWeekdayError] = useState("");
  const [targetError, setTargetError] = useState("");
  const [submissionPending, setSubmissionPending] = useState(false);
  const fieldId = (name) => `${idPrefix}-${name}`;

  function updateField(event) {
    const { name, value } = event.target;
    setForm((currentForm) => ({
      ...currentForm,
      [name]: value,
      ...(name === "frequency" && value !== "CUSTOM"
        ? { recurrenceWeekdays: [] }
        : {}),
    }));
    if (name === "title" && value.trim()) {
      setError("");
    }
    if (name === "frequency" && value !== "CUSTOM") {
      setWeekdayError("");
    }
    if (name === "targetValue") {
      setTargetError("");
    }
    if (name === "status" && value === "COMPLETED") {
      setShowReflection(true);
    }
  }

  function toggleWeekday(dayValue) {
    setForm((currentForm) => {
      const exists = currentForm.recurrenceWeekdays.includes(dayValue);
      const nextDays = exists
        ? currentForm.recurrenceWeekdays.filter((day) => day !== dayValue)
        : [...currentForm.recurrenceWeekdays, dayValue].sort((a, b) => a - b);
      if (nextDays.length > 0) {
        setWeekdayError("");
      }
      return { ...currentForm, recurrenceWeekdays: nextDays };
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submissionPending || isSubmitting) {
      return;
    }

    const title = form.title.trim();
    if (!title) {
      setError("Enter a task title.");
      return;
    }

    if (form.frequency === "CUSTOM" && form.recurrenceWeekdays.length === 0) {
      setWeekdayError("Select at least one weekday.");
      return;
    }

    let parsedTargetValue = null;
    if (form.targetValue.trim() !== "") {
      parsedTargetValue = Number(form.targetValue);
      if (!Number.isFinite(parsedTargetValue) || parsedTargetValue <= 0) {
        setTargetError("Enter a positive target number.");
        return;
      }
    }

    setSubmissionPending(true);
    try {
      await onSubmit({
        title,
        description: form.description,
        status: form.status,
        priority: form.priority,
        frequency: form.frequency,
        recurrenceWeekdays:
          form.frequency === "CUSTOM" ? form.recurrenceWeekdays : [],
        dueDate: form.dueDate,
        difficulty: form.difficulty || null,
        targetValue: parsedTargetValue,
        unit: form.unit,
        projectId: form.projectId || null,
        goalId: form.goalId || null,
        note: form.note,
        mood: form.mood,
      });
    } finally {
      setSubmissionPending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-subtle bg-card p-5 shadow-sm"
    >
      <div>
        <label htmlFor={fieldId("title")} className="mb-1 block text-sm font-medium text-slate-700">
          Task title <span aria-hidden="true">*</span>
        </label>
        <input
          id={fieldId("title")}
          name="title"
          type="text"
          value={form.title}
          onChange={updateField}
          maxLength={120}
          required
          autoComplete="off"
          autoFocus={autoFocusTitle}
          className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary outline-none placeholder:text-muted focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          placeholder="e.g. Prepare project proposal"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? fieldId("title-error") : undefined}
        />
        {error && (
          <p id={fieldId("title-error")} role="alert" className="mt-1 text-sm text-red-600">
            {error}
          </p>
        )}
      </div>

      <div>
        <label htmlFor={fieldId("description")} className="mb-1 block text-sm font-medium text-slate-700">
          Description <span className="font-normal text-slate-500">(optional)</span>
        </label>
        <textarea
          id={fieldId("description")}
          name="description"
          value={form.description}
          onChange={updateField}
          rows={2}
          maxLength={1000}
          className="w-full resize-y rounded-lg border border-subtle bg-card px-3 py-2 text-primary outline-none placeholder:text-muted focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          placeholder="Add helpful details"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor={fieldId("status")} className="mb-1 block text-sm font-medium text-slate-700">
            Status
          </label>
          <select
            id={fieldId("status")}
            name="status"
            value={form.status}
            onChange={updateField}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary"
          >
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
        <div>
          <label htmlFor={fieldId("priority")} className="mb-1 block text-sm font-medium text-slate-700">
            Priority
          </label>
          <select
            id={fieldId("priority")}
            name="priority"
            value={form.priority}
            onChange={updateField}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary"
          >
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </select>
        </div>
        <div>
          <label htmlFor={fieldId("frequency")} className="mb-1 block text-sm font-medium text-slate-700">
            Frequency
          </label>
          <select
            id={fieldId("frequency")}
            name="frequency"
            value={form.frequency}
            onChange={updateField}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary"
          >
            <option value="NONE">Does not repeat</option>
            <option value="DAILY">Daily</option>
            <option value="WEEKLY">Weekly</option>
            <option value="MONTHLY">Monthly</option>
            <option value="CUSTOM">Custom weekdays</option>
          </select>
        </div>
        <div>
          <label htmlFor={fieldId("due-date")} className="mb-1 block text-sm font-medium text-slate-700">
            Due date <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id={fieldId("due-date")}
            name="dueDate"
            type="date"
            value={form.dueDate}
            onChange={updateField}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary"
          />
        </div>
      </div>

      {form.frequency === "CUSTOM" && (
        <div className="rounded-lg border border-subtle bg-surface p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-secondary">
            Repeat on weekdays
          </p>
          <div className="flex flex-wrap gap-2">
            {WEEKDAY_OPTIONS.map((day) => {
              const selected = form.recurrenceWeekdays.includes(day.value);
              return (
                <button
                  key={day.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleWeekday(day.value)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? "border-blue-500 bg-blue-600 text-white"
                      : "border-subtle bg-card text-secondary hover:bg-surface"
                  }`}
                >
                  {day.shortLabel}
                </button>
              );
            })}
          </div>
          {weekdayError && (
            <p role="alert" className="mt-2 text-xs text-red-600">
              {weekdayError}
            </p>
          )}
        </div>
      )}

      {form.frequency !== "NONE" && (
        <p className="text-xs text-slate-500">
          Leave due date blank for a flexible habit, or set a date to schedule the next occurrence after completion.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={fieldId("difficulty")} className="mb-1 block text-sm font-medium text-slate-700">
            Difficulty <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <select
            id={fieldId("difficulty")}
            name="difficulty"
            value={form.difficulty}
            onChange={updateField}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary"
          >
            <option value="">Not set</option>
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
        </div>
        <div>
          <label htmlFor={fieldId("target-value")} className="mb-1 block text-sm font-medium text-slate-700">
            Target amount <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id={fieldId("target-value")}
            name="targetValue"
            type="number"
            min="0.01"
            step="any"
            value={form.targetValue}
            onChange={updateField}
            placeholder="e.g. 30"
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary"
          />
          {targetError && (
            <p role="alert" className="mt-1 text-xs text-red-600">
              {targetError}
            </p>
          )}
        </div>
        <div>
          <label htmlFor={fieldId("unit")} className="mb-1 block text-sm font-medium text-slate-700">
            Unit <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id={fieldId("unit")}
            name="unit"
            type="text"
            maxLength={40}
            value={form.unit}
            onChange={updateField}
            placeholder="e.g. minutes, pages"
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={fieldId("project")} className="mb-1 block text-sm font-medium text-slate-700">
            Project / Challenge <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <select
            id={fieldId("project")}
            name="projectId"
            value={form.projectId}
            onChange={updateField}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary"
          >
            <option value="">No project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
                {project.kind === "CHALLENGE" ? " (Challenge)" : ""}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={fieldId("goal")} className="mb-1 block text-sm font-medium text-slate-700">
            Long-term goal <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <select
            id={fieldId("goal")}
            name="goalId"
            value={form.goalId}
            onChange={updateField}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary"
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

      <div className="rounded-lg border border-subtle bg-surface p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-secondary">
            Completion reflection (note &amp; mood)
          </span>
          <button
            type="button"
            onClick={() => setShowReflection((open) => !open)}
            className="text-xs font-semibold text-accent-blue hover:underline"
          >
            {showReflection ? "Hide" : "Add reflection"}
          </button>
        </div>

        {showReflection && (
          <div className="mt-3 space-y-3">
            <div>
              <p className="mb-1.5 text-xs font-medium text-secondary">Mood (1–5)</p>
              <div className="flex flex-wrap gap-2">
                {moodChoices.map((choice) => {
                  const active = form.mood === choice.value;
                  return (
                    <button
                      key={choice.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          mood: active ? null : choice.value,
                        }))
                      }
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? "border-blue-500 bg-blue-600 text-white"
                          : "border-subtle bg-card text-secondary hover:bg-surface"
                      }`}
                    >
                      {choice.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label htmlFor={fieldId("note")} className="mb-1 block text-xs font-medium text-secondary">
                Completion note
              </label>
              <textarea
                id={fieldId("note")}
                name="note"
                rows={2}
                maxLength={1000}
                value={form.note}
                onChange={updateField}
                placeholder="How did it go?"
                className="w-full resize-y rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={submissionPending || isSubmitting}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submissionPending || isSubmitting ? "Saving..." : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
