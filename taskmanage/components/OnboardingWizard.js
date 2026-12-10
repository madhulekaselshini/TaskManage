"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

const fallbackZones = ["UTC", "Asia/Kolkata", "America/New_York", "America/Los_Angeles", "Europe/London", "Europe/Paris", "Asia/Tokyo", "Australia/Sydney"];

function getBrowserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function subscribeToBrowserTimeZone() {
  return () => {};
}

export default function OnboardingWizard({ initialName = "", initialTimeZone = "UTC", autoDetectTimeZone = false }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [selectedTimeZone, setSelectedTimeZone] = useState(null);
  const detectedTimeZone = useSyncExternalStore(
    subscribeToBrowserTimeZone,
    getBrowserTimeZone,
    () => initialTimeZone,
  );
  const timeZone =
    selectedTimeZone ??
    (autoDetectTimeZone ? detectedTimeZone : initialTimeZone);
  const [focusDuration, setFocusDuration] = useState(25);
  const [goalTitle, setGoalTitle] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [starterTasks, setStarterTasks] = useState(["", "", ""]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const zones = useMemo(() => {
    const supported = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : fallbackZones;
    return [...new Set([timeZone, ...fallbackZones, ...supported])].sort((a, b) => a.localeCompare(b));
  }, [timeZone]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    const tasks = starterTasks.map((title) => title.trim()).filter(Boolean);
    if (!name.trim()) return setError("Enter the name you want TaskManage to use.");
    if (!tasks.length) return setError("Add at least one starter task.");
    setSaving(true);
    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, timeZone, preferredFocusDurationMinutes: Number(focusDuration), goalTitle, projectTitle, starterTasks: tasks }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Could not save onboarding.");
      router.replace("/");
      router.refresh();
    } catch (cause) {
      setError(cause.message || "Could not save onboarding.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass = "mt-1 w-full rounded-lg border border-subtle bg-card px-3 py-2.5 text-primary";
  return (
    <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-blue">Welcome to TaskManage</p>
        <h1 className="mt-1 text-3xl font-bold text-primary">Set up your workspace</h1>
        <p className="mt-2 text-secondary">A few quick choices will make your Today dashboard useful from the start.</p>
      </header>
      <form onSubmit={submit} className="space-y-5">
        <section className="rounded-2xl border border-subtle bg-card p-5 sm:p-6">
          <h2 className="font-semibold text-primary">1. Your name and timezone</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-secondary">Display name<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className={inputClass} /></label>
            <label className="text-sm font-medium text-secondary">Timezone<select value={timeZone} onChange={(event) => setSelectedTimeZone(event.target.value)} className={inputClass}>{zones.map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}</select></label>
          </div>
        </section>
        <section className="rounded-2xl border border-subtle bg-card p-5 sm:p-6">
          <h2 className="font-semibold text-primary">2. Default Focus duration</h2>
          <p className="mt-1 text-sm text-secondary">You can change this before starting any session.</p>
          <label className="mt-3 block max-w-xs text-sm font-medium text-secondary">Minutes<select value={focusDuration} onChange={(event) => setFocusDuration(event.target.value)} className={inputClass}>{[15, 25, 30, 45, 50, 60, 90].map((duration) => <option key={duration} value={duration}>{duration} minutes</option>)}</select></label>
        </section>
        <section className="rounded-2xl border border-subtle bg-card p-5 sm:p-6">
          <h2 className="font-semibold text-primary">3. Start with a goal or project <span className="font-normal text-muted">(optional)</span></h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-secondary">First goal<input maxLength={120} value={goalTitle} onChange={(event) => setGoalTitle(event.target.value)} className={inputClass} placeholder="e.g. Build my portfolio" /></label>
            <label className="text-sm font-medium text-secondary">First project<input maxLength={120} value={projectTitle} onChange={(event) => setProjectTitle(event.target.value)} className={inputClass} placeholder="e.g. Portfolio website" /></label>
          </div>
        </section>
        <section className="rounded-2xl border border-subtle bg-card p-5 sm:p-6">
          <h2 className="font-semibold text-primary">4. Add 1–3 tasks for today</h2>
          <div className="mt-4 space-y-3">
            {starterTasks.map((title, index) => <label key={index} className="block text-sm font-medium text-secondary">Task {index + 1}{index === 0 && <span aria-hidden="true"> *</span>}<input maxLength={120} required={index === 0} value={title} onChange={(event) => setStarterTasks((items) => items.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} className={inputClass} placeholder={index === 0 ? "e.g. Plan my top priorities" : "Add another task"} /></label>)}
          </div>
        </section>
        {error && <p role="alert" className="rounded-lg border border-accent-red/30 bg-card p-3 text-sm text-accent-red">{error}</p>}
        <button type="submit" disabled={saving} className="w-full rounded-lg bg-accent-blue px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{saving ? "Setting up…" : "Finish setup"}</button>
      </form>
    </main>
  );
}
