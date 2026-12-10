"use client";

import { useRef, useState } from "react";
import { formatRecurrenceWeekdays } from "@/lib/task-recurrence";

async function readJsonResponse(response, fallback) {
  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("The server returned an invalid Coach response.");
    }
    throw error;
  }
  if (!response.ok) {
    throw new Error(data?.error || fallback);
  }
  return data;
}

function formatDueDate(dateKey) {
  if (!dateKey) return "No due date";
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    dateStyle: "long",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function getProposalPreview(proposal) {
  if (proposal.type === "CREATE_RECURRING_TASK") {
    const schedule =
      proposal.frequency === "CUSTOM"
        ? formatRecurrenceWeekdays(proposal.recurrenceWeekdays)
        : proposal.frequency.toLowerCase();
    return `Create “${proposal.title}” · ${schedule} · ${formatDueDate(proposal.dueDate)}`;
  }
  return `Change “${proposal.taskTitle}” due date to ${formatDueDate(proposal.dueDate)}`;
}

export default function CoachView({ initialEnabled }) {
  const generationControllerRef = useRef(null);
  const [enabled, setEnabled] = useState(initialEnabled);
  const [consentChecked, setConsentChecked] = useState(false);
  const [requestText, setRequestText] = useState("");
  const [plan, setPlan] = useState(null);
  const [pendingProposal, setPendingProposal] = useState(null);
  const [appliedProposals, setAppliedProposals] = useState([]);
  const [isSavingConsent, setIsSavingConsent] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [applyingProposal, setApplyingProposal] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function setCoachConsent(action) {
    if (action === "disable") {
      generationControllerRef.current?.abort();
      setPlan(null);
      setPendingProposal(null);
      setAppliedProposals([]);
    }

    setIsSavingConsent(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await readJsonResponse(response, "Could not update Coach consent.");
      setEnabled(data.enabled);
      setConsentChecked(false);
      setPlan(null);
      setPendingProposal(null);
      setAppliedProposals([]);
      setNotice(
        data.enabled
          ? "Coach enabled. It will only receive context when you request a plan."
          : "Coach disabled. No new context will be sent.",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update Coach consent.");
    } finally {
      setIsSavingConsent(false);
    }
  }

  async function generatePlan(event) {
    event.preventDefault();
    const controller = new AbortController();
    generationControllerRef.current = controller;
    setIsGenerating(true);
    setError("");
    setNotice("");
    setPendingProposal(null);
    setAppliedProposals([]);
    try {
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "plan", request: requestText }),
        signal: controller.signal,
      });
      const data = await readJsonResponse(response, "Could not generate a Coach plan.");
      setPlan(data.plan);
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return;
      setError(cause instanceof Error ? cause.message : "Could not generate a Coach plan.");
    } finally {
      if (generationControllerRef.current === controller) {
        generationControllerRef.current = null;
      }
      setIsGenerating(false);
    }
  }

  async function applyProposal(proposal, index) {
    if (applyingProposal !== null) return;

    setApplyingProposal(index);
    setError("");
    setNotice("");
    try {
      const isCreate = proposal.type === "CREATE_RECURRING_TASK";
      const response = await fetch(
        isCreate ? "/api/tasks" : `/api/tasks/${proposal.taskId}`,
        {
          method: isCreate ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isCreate
              ? {
                  title: proposal.title,
                  description: proposal.description,
                  frequency: proposal.frequency,
                  recurrenceWeekdays: proposal.recurrenceWeekdays,
                  dueDate: proposal.dueDate,
                  priority: "MEDIUM",
                  status: "PENDING",
                }
              : { dueDate: proposal.dueDate },
          ),
        },
      );
      await readJsonResponse(response, "Could not apply this Coach proposal.");
      setAppliedProposals((current) => [...current, index]);
      setPendingProposal(null);
      setNotice("The approved proposal was applied.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not apply this proposal.");
    } finally {
      setApplyingProposal(null);
    }
  }

  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8"
    >
      <header className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-violet">
          Optional AI assistant
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-primary">
          Productivity Coach
        </h1>
        <p className="mt-2 text-secondary">
          Get a plan from your current tasks, streaks, focus sessions, projects,
          and goals.
        </p>
      </header>

      <section className="rounded-2xl border border-subtle bg-card p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-primary">
          Your data and consent
        </h2>
        <p className="mt-2 text-sm text-secondary">
          When you opt in and click Generate plan, the server sends OpenAI your
          optional request text, local date and timezone, active task titles and scheduling details,
          streak counts, today’s completed focus totals, and active project and
          goal names/dates. It does not send account credentials, email,
          completion notes, or push subscriptions. Prompts are not saved by
          TaskManage. You can opt out at any time.
        </p>
        {enabled ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-accent-green-soft p-4">
            <p className="text-sm font-medium text-accent-green">
              Coach is enabled. Context is only sent when you request a plan.
            </p>
            <button
              type="button"
              onClick={() => setCoachConsent("disable")}
              disabled={isSavingConsent}
              className="rounded-lg border border-subtle bg-card px-3 py-2 text-sm font-semibold text-secondary hover:bg-surface disabled:opacity-60"
            >
              {isSavingConsent ? "Saving…" : "Opt out"}
            </button>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-subtle bg-surface p-4">
            <label className="flex items-start gap-2 text-sm text-primary">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(event) => setConsentChecked(event.target.checked)}
                className="mt-1 accent-violet-600"
              />
              <span>
                I understand that my productivity context will be sent to OpenAI
                only when I request a plan.
              </span>
            </label>
            <button
              type="button"
              onClick={() => setCoachConsent("enable")}
              disabled={!consentChecked || isSavingConsent}
              className="mt-3 rounded-lg bg-accent-violet px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSavingConsent ? "Saving…" : "Opt in to Coach"}
            </button>
          </div>
        )}
      </section>

      {enabled && (
        <section className="mt-5 rounded-2xl border border-subtle bg-card p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-primary">Create a plan</h2>
          <p className="mt-1 text-sm text-secondary">
            Plan generation is read-only. Proposed task changes stay as previews
            until you confirm them below.
          </p>
          <form onSubmit={generatePlan} className="mt-4">
            <label
              htmlFor="coach-request"
              className="block text-sm font-medium text-secondary"
            >
              What would you like help with? (optional)
            </label>
            <textarea
              id="coach-request"
              value={requestText}
              onChange={(event) => setRequestText(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder="For example: Help me choose a realistic focus for today."
              className="mt-1 w-full resize-y rounded-lg border border-subtle bg-card px-3 py-2 text-sm text-primary"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-muted">
                {requestText.length}/500 characters
              </span>
              <button
                type="submit"
                disabled={isGenerating}
                className="rounded-lg bg-accent-violet px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
              >
                {isGenerating ? "Creating plan…" : "Generate plan"}
              </button>
            </div>
          </form>

          {plan && (
            <div className="mt-6 space-y-4">
              <article className="rounded-xl border border-accent-violet/20 bg-accent-violet-soft p-4">
                <h3 className="font-semibold text-primary">Coach summary</h3>
                <p className="mt-2 whitespace-pre-wrap text-sm text-secondary">
                  {plan.summary}
                </p>
              </article>

              {plan.priorities.length > 0 && (
                <section aria-labelledby="coach-priorities-heading">
                  <h3
                    id="coach-priorities-heading"
                    className="font-semibold text-primary"
                  >
                    Suggested priorities
                  </h3>
                  <ol className="mt-2 space-y-2">
                    {plan.priorities.map((priority, index) => (
                      <li
                        key={priority.taskId}
                        className="flex gap-3 rounded-xl border border-subtle bg-surface p-3"
                      >
                        <span className="font-bold text-accent-violet">
                          {index + 1}
                        </span>
                        <div>
                          <p className="font-medium text-primary">
                            {priority.title}
                          </p>
                          <p className="mt-1 text-sm text-secondary">
                            {priority.reason}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {plan.proposals.length > 0 && (
                <section aria-labelledby="coach-proposals-heading">
                  <h3
                    id="coach-proposals-heading"
                    className="font-semibold text-primary"
                  >
                    Proposed changes · review before applying
                  </h3>
                  <div className="mt-2 space-y-3">
                    {plan.proposals.map((proposal, index) => {
                      const applied = appliedProposals.includes(index);
                      const needsConfirmation = pendingProposal === index;
                      return (
                        <article
                          key={`${proposal.type}-${proposal.taskId ?? proposal.title}-${index}`}
                          className="rounded-xl border border-amber-300 bg-amber-50 p-4"
                        >
                          <p className="font-semibold text-amber-950">
                            {getProposalPreview(proposal)}
                          </p>
                          <p className="mt-1 text-sm text-amber-900">
                            {proposal.reason}
                          </p>
                          {applied ? (
                            <p role="status" className="mt-3 text-sm font-semibold text-emerald-800">
                              Applied
                            </p>
                          ) : needsConfirmation ? (
                            <div
                              role="group"
                              aria-label="Confirm this Coach proposal"
                              className="mt-3 flex flex-wrap gap-2"
                            >
                              <button
                                type="button"
                                onClick={() => applyProposal(proposal, index)}
                                disabled={applyingProposal !== null}
                                className="rounded-lg bg-amber-800 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-60"
                              >
                                {applyingProposal === index
                                  ? "Applying…"
                                  : "Confirm and apply"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingProposal(null)}
                                disabled={applyingProposal !== null}
                                className="rounded-lg border border-amber-800/30 px-3 py-2 text-sm font-semibold text-amber-950"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingProposal(index)}
                              className="mt-3 rounded-lg border border-amber-800/30 px-3 py-2 text-sm font-semibold text-amber-950 hover:bg-amber-100"
                            >
                              Review & confirm
                            </button>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}
        </section>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-accent-red/30 bg-card p-3 text-sm text-accent-red">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-4 rounded-lg border border-accent-green/30 bg-card p-3 text-sm text-accent-green">
          {notice}
        </p>
      )}
    </main>
  );
}
