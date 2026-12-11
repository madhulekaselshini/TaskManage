"use client";

import { useEffect, useState } from "react";
import { decodeVapidPublicKey } from "@/lib/push-client";
import {
  getLocalFocusAlertPreference,
  setLocalFocusAlertPreference,
} from "@/lib/focus-alert-client";
import { fetchWithRecovery } from "@/lib/client-fetch";
import FocusNotificationsSetting from "./FocusNotificationsSetting";

async function readResponse(response, fallback) {
  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("The server returned an invalid notification response.");
    }
    throw error;
  }
  if (!response.ok) throw new Error(data?.error || fallback);
  return data;
}

function getErrorMessage(error, fallback) {
  return error instanceof Error ? error.message : fallback;
}

export default function NotificationSettings({ timeZone }) {
  const [taskRemindersEnabled, setTaskRemindersEnabled] = useState(false);
  const [focusNotificationsEnabled, setFocusNotificationsEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [browserPermission, setBrowserPermission] = useState("unsupported");

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        setBrowserPermission(
          "Notification" in window
            ? Notification.permission
            : "unsupported",
        );
      }
    });

    async function loadSettings() {
      try {
        if (!("serviceWorker" in navigator)) {
          setTaskRemindersEnabled(false);
          setFocusNotificationsEnabled(
            "Notification" in window &&
              Notification.permission === "granted" &&
              getLocalFocusAlertPreference(),
          );
          return;
        }

        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (!subscription) {
          setTaskRemindersEnabled(false);
          setFocusNotificationsEnabled(
            "Notification" in window &&
              Notification.permission === "granted" &&
              getLocalFocusAlertPreference(),
          );
          return;
        }

        const response = await fetchWithRecovery(
          `/api/push-subscriptions?endpoint=${encodeURIComponent(subscription.endpoint)}`,
          { cache: "no-store" },
        );
        const settings = await readResponse(response, "Could not read notification settings.");
        if (!active) return;
        setTaskRemindersEnabled(Boolean(settings.taskRemindersEnabled));
        setFocusNotificationsEnabled(Boolean(settings.focusNotificationsEnabled));
        setLocalFocusAlertPreference(Boolean(settings.focusNotificationsEnabled));
      } catch (cause) {
        if (active) setError(getErrorMessage(cause, "Could not read notification settings."));
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadSettings();
    return () => {
      active = false;
    };
  }, []);

  async function requestBrowserPermission() {
    if (!("Notification" in window)) return;
    setError("");
    try {
      const permission = await Notification.requestPermission();
      setBrowserPermission(permission);
      if (permission !== "granted") setError("Browser notifications are still blocked. Allow them in your browser settings to receive push alerts.");
    } catch (cause) {
      setError(getErrorMessage(cause, "Could not request browser notification permission."));
    }
  }

  async function updateTaskReminders(event) {
    const enabled = event.target.checked;
    setError("");
    setIsSaving(true);

    try {
      if (
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        throw new Error("This browser does not support push notifications.");
      }

      if (enabled) {
        const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
        if (!vapidPublicKey) throw new Error("Browser notifications are not configured yet.");

        const permission = Notification.permission === "default"
          ? await Notification.requestPermission()
          : Notification.permission;
        if (permission !== "granted") {
          throw new Error("Allow notifications in your browser to enable task reminders.");
        }

        await navigator.serviceWorker.register("/sw.js");
        const registration = await navigator.serviceWorker.ready;
        const subscription =
          (await registration.pushManager.getSubscription()) ||
          (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: decodeVapidPublicKey(vapidPublicKey),
          }));
        const response = await fetch("/api/push-subscriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "tasks", subscription: subscription.toJSON() }),
        });
        const settings = await readResponse(response, "Could not enable task reminders.");
        setTaskRemindersEnabled(Boolean(settings.taskRemindersEnabled));
        setFocusNotificationsEnabled(Boolean(settings.focusNotificationsEnabled));
        setLocalFocusAlertPreference(Boolean(settings.focusNotificationsEnabled));
      } else {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          const response = await fetch("/api/push-subscriptions", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: subscription.endpoint, channel: "tasks" }),
          });
          const settings = await readResponse(response, "Could not disable task reminders.");
          setTaskRemindersEnabled(Boolean(settings.taskRemindersEnabled));
          setFocusNotificationsEnabled(Boolean(settings.focusNotificationsEnabled));
          setLocalFocusAlertPreference(Boolean(settings.focusNotificationsEnabled));
          if (!settings.retained) await subscription.unsubscribe();
        } else {
          setTaskRemindersEnabled(false);
        }
      }
    } catch (cause) {
      setError(getErrorMessage(cause, "The browser notification request failed."));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <section aria-labelledby="task-reminders-heading" className="rounded-xl border border-subtle bg-card p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="task-reminders-heading" className="font-semibold text-primary">Task reminders</h2>
            <p className="mt-1 text-sm text-secondary">
              Receive a reminder after 8:30 a.m. in {timeZone}, one day before an unfinished task is due.
            </p>
          </div>
          <label className="flex shrink-0 items-center gap-3 text-sm font-medium text-secondary">
            <span>{taskRemindersEnabled ? "On" : "Off"}</span>
            <input
              type="checkbox"
              checked={taskRemindersEnabled}
              onChange={updateTaskReminders}
              disabled={isLoading || isSaving}
              aria-label="Enable task reminder notifications"
              className="size-5 accent-blue-600"
            />
          </label>
        </div>
        {isLoading && <p role="status" className="mt-3 text-sm text-muted">Checking browser notification settings…</p>}
      </section>

      <FocusNotificationsSetting
        enabled={focusNotificationsEnabled}
        isLoading={isLoading}
        onEnabledChange={setFocusNotificationsEnabled}
      />

      <section aria-labelledby="browser-permission-heading" className="rounded-xl border border-subtle bg-card p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="browser-permission-heading" className="font-semibold text-primary">Browser permission</h2>
            <p className="mt-1 text-sm text-secondary">Current status: <span className="font-medium capitalize">{browserPermission}</span></p>
          </div>
          <button type="button" disabled={browserPermission === "unsupported" || browserPermission === "granted"} onClick={requestBrowserPermission} className="rounded-lg border border-subtle px-3 py-2 text-sm font-semibold text-secondary hover:bg-surface disabled:opacity-50">
            Request permission
          </button>
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-card p-3 text-sm text-accent-red">
          {error}
        </p>
      )}
    </div>
  );
}
