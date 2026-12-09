"use client";

import { useState } from "react";

const emptyTask = {
  title: "",
  description: "",
  status: "PENDING",
  priority: "MEDIUM",
  frequency: "NONE",
  dueDate: "",
};

export default function TaskForm({
  initialTask = emptyTask,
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
    dueDate: initialTask.dueDate ?? "",
  });
  const [error, setError] = useState("");
  const [submissionPending, setSubmissionPending] = useState(false);
  const fieldId = (name) => `${idPrefix}-${name}`;

  function updateField(event) {
    const { name, value } = event.target;
    setForm((currentForm) => ({ ...currentForm, [name]: value }));
    if (name === "title" && value.trim()) {
      setError("");
    }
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

    setSubmissionPending(true);
    try {
      await onSubmit({ ...form, title });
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
          rows={3}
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
          </select>
        </div>
        <div>
          <label htmlFor={fieldId("due-date")} className="mb-1 block text-sm font-medium text-slate-700">
            Due date {form.frequency === "NONE" ? (
              <span className="font-normal text-slate-500">(optional)</span>
            ) : (
              <span aria-hidden="true">*</span>
            )}
          </label>
          <input
            id={fieldId("due-date")}
            name="dueDate"
            type="date"
            value={form.dueDate}
            onChange={updateField}
            required={form.frequency !== "NONE"}
            className="w-full rounded-lg border border-subtle bg-card px-3 py-2 text-primary"
          />
          {form.frequency !== "NONE" && (
            <p className="mt-1 text-xs text-slate-500">
              The next due date follows this task’s due date. If you complete it late, missed intervals are skipped.
            </p>
          )}
        </div>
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
