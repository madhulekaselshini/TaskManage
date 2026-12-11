"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { getStoredThemePreference, saveThemePreference, subscribeToThemePreference } from "@/lib/theme-preference";
import { fetchWithRecovery } from "@/lib/client-fetch";

const commonZones = ["UTC", "Asia/Kolkata", "America/New_York", "America/Los_Angeles", "Europe/London", "Europe/Paris", "Asia/Tokyo", "Australia/Sydney"];
const durations = [5, 15, 25, 30, 45, 50, 60, 90, 120, 180, 240];
const getServerThemePreference = () => "system";

async function parseResponse(response, fallback) {
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error || fallback);
  return data;
}

export default function AccountPreferences({ initialTimeZone }) {
  const [profile, setProfile] = useState(null);
  const [timeZone, setTimeZone] = useState(initialTimeZone || "UTC");
  const [duration, setDuration] = useState(25);
  const theme = useSyncExternalStore(
    subscribeToThemePreference,
    getStoredThemePreference,
    getServerThemePreference,
  );
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const zones = useMemo(() => {
    const supported = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : commonZones;
    return [...new Set([timeZone, ...commonZones, ...supported])].sort((a, b) => a.localeCompare(b));
  }, [timeZone]);

  useEffect(() => {
    const controller = new AbortController();
    fetchWithRecovery("/api/user/profile", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => parseResponse(response, "Could not load preferences."))
      .then(({ profile: result }) => {
        setProfile(result);
        setTimeZone(result.timeZone || initialTimeZone || "UTC");
        setDuration(result.preferredFocusDurationMinutes || 25);
      })
      .catch((cause) => {
        if (cause.name !== "AbortError") {
          setError(cause.message || "Could not load preferences.");
        }
      });
    return () => controller.abort();
  }, [initialTimeZone]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timeZone, preferredFocusDurationMinutes: Number(duration) }),
      });
      const data = await parseResponse(response, "Could not save preferences.");
      setProfile((current) => ({ ...current, ...data.profile }));
      setMessage("Preferences saved.");
    } catch (cause) {
      setError(cause.message || "Could not save preferences.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="account-preferences-heading" className="rounded-xl border border-subtle bg-card p-5 sm:p-6">
      <h2 id="account-preferences-heading" className="font-semibold text-primary">Appearance &amp; preferences</h2>
      <form onSubmit={save} className="mt-4 space-y-4">
        <label className="block text-sm font-medium text-secondary">Appearance
          <select value={theme} onChange={(event) => saveThemePreference(event.target.value)} className="mt-1 w-full rounded-lg border border-subtle bg-card px-3 py-2.5 text-primary sm:max-w-sm">
            <option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option>
          </select>
        </label>
        <label className="block text-sm font-medium text-secondary">Timezone
          <select value={timeZone} onChange={(event) => setTimeZone(event.target.value)} className="mt-1 w-full rounded-lg border border-subtle bg-card px-3 py-2.5 text-primary sm:max-w-sm">
            {zones.map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-secondary">Default Focus duration
          <select value={duration} onChange={(event) => setDuration(event.target.value)} className="mt-1 w-full rounded-lg border border-subtle bg-card px-3 py-2.5 text-primary sm:max-w-sm">
            {durations.map((minutes) => <option key={minutes} value={minutes}>{minutes} minutes</option>)}
          </select>
        </label>
        {error && <p role="alert" className="text-sm text-accent-red">{error}</p>}
        {message && <p role="status" className="text-sm text-accent-green">{message}</p>}
        <button type="submit" disabled={saving || !profile} className="rounded-lg bg-accent-blue px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{saving ? "Saving…" : "Save preferences"}</button>
      </form>
    </section>
  );
}
