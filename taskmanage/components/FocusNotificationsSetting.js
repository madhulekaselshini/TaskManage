"use client";

import { useEffect, useState } from "react";
import { decodeVapidPublicKey } from "@/lib/push-client";
import {
  playFocusCompletionChime,
  setLocalFocusAlertPreference,
  showBrowserFocusNotification,
} from "@/lib/focus-alert-client";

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
  if (!response.ok) {
    throw new Error(data?.error || fallback);
  }
  return data;
}

export default function FocusNotificationsSetting({
  className = "mt-4",
  enabled,
  isLoading,
  onEnabledChange,
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [permissionState, setPermissionState] = useState("checking");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const hasVapidPublicKey = Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY);

  useEffect(() => {
    let active = true;
    const permissionQuery =
      typeof window !== "undefined" &&
      "Notification" in window &&
      navigator.permissions?.query
        ? navigator.permissions.query({ name: "notifications" })
        : Promise.resolve();

    permissionQuery
      .catch(() => {})
      .then(() => {
        if (active) {
          setPermissionState(
            typeof window !== "undefined" && "Notification" in window
              ? Notification.permission
              : "unsupported",
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function updateSetting(event) {
    const nextEnabled = event.target.checked;
    setError("");
    setNotice("");
    setIsSaving(true);

    try {
      if (!("Notification" in window)) {
        throw new Error("This browser does not support notifications.");
      }

      const supportsPush =
        "serviceWorker" in navigator && "PushManager" in window;
      const registration = supportsPush
        ? await navigator.serviceWorker.getRegistration("/")
        : null;
      const currentSubscription =
        await registration?.pushManager.getSubscription();

      if (nextEnabled) {
        const permission =
          Notification.permission === "default"
            ? await Notification.requestPermission()
            : Notification.permission;
        setPermissionState(permission);
        if (permission !== "granted") {
          throw new Error(
            "Allow notifications in your browser to enable focus alerts.",
          );
        }

        const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
        if (publicKey && supportsPush) {
          await navigator.serviceWorker.register("/sw.js");
          const readyRegistration = await navigator.serviceWorker.ready;
          const subscription =
            currentSubscription ||
            (await readyRegistration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: decodeVapidPublicKey(publicKey),
            }));
          const response = await fetch("/api/push-subscriptions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              channel: "focus",
              subscription: subscription.toJSON(),
            }),
          });
          const settings = await readResponse(
            response,
            "Could not enable focus notifications.",
          );
          setLocalFocusAlertPreference(true);
          onEnabledChange?.(Boolean(settings.focusNotificationsEnabled));
          setNotice(
            "Focus notifications are on. You will be alerted as soon as a session ends.",
          );
        } else {
          setLocalFocusAlertPreference(true);
          onEnabledChange?.(true);
          setNotice(
            "Browser notifications are on while TaskManage is open.",
          );
        }
      } else {
        setLocalFocusAlertPreference(false);

        if (currentSubscription) {
          const response = await fetch("/api/push-subscriptions", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              endpoint: currentSubscription.endpoint,
              channel: "focus",
            }),
          });
          const result = await readResponse(
            response,
            "Could not disable focus notifications.",
          );
          onEnabledChange?.(Boolean(result.focusNotificationsEnabled));
          if (!result.retained) {
            await currentSubscription.unsubscribe();
          }
        } else {
          onEnabledChange?.(false);
        }
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The focus notification request failed.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function sendTestNotification() {
    setError("");
    setNotice("");

    playFocusCompletionChime();
    if (typeof window !== "undefined" && "Notification" in window) {
      setPermissionState(Notification.permission);
    }
    const shown = await showBrowserFocusNotification({
      title: "TaskManage – Focus Notification Test",
      body: "Focus completion alerts are working on this browser.",
      tag: "focus-session-test",
      url: "/",
    });

    if (shown) {
      setNotice(
        "Test notification sent. If you don't see a popup, check Windows Notifications / Focus Assist settings for your browser.",
      );
    } else {
      setError(
        "Browser permission is not granted. Allow notifications in your browser site settings.",
      );
    }
  }

  return (
    <section
      aria-labelledby="focus-notifications-heading"
      className={`${className} rounded-xl border border-slate-200 bg-card p-5 shadow-sm`.trim()}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="focus-notifications-heading"
            className="font-semibold text-slate-900"
          >
            Focus session notifications
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Get an alert and chime as soon as a focus timer ends
            {hasVapidPublicKey
              ? ", plus push notifications when TaskManage is closed."
              : " while TaskManage is open."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {enabled && (
            <button
              type="button"
              onClick={sendTestNotification}
              className="rounded-lg border border-slate-300 bg-card px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Test alert
            </button>
          )}
          <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
            <span>{enabled ? "On" : "Off"}</span>
            <input
              type="checkbox"
              checked={enabled}
              onChange={updateSetting}
              disabled={isLoading || isSaving}
              className="size-5 accent-blue-600"
              aria-label="Enable focus session notifications"
            />
          </label>
        </div>
      </div>
      {isLoading && (
        <p className="mt-2 text-sm text-slate-500">
          Checking focus notification settings...
        </p>
      )}
      {notice && (
        <p role="status" className="mt-3 text-sm text-emerald-700">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <p className="mt-2 text-xs text-slate-500">
        Browser permission:{" "}
        <span className="font-semibold text-slate-700">
          {permissionState === "checking"
            ? "Checking..."
            : permissionState === "granted"
              ? "Allowed"
              : permissionState === "denied"
                ? "Blocked (enable in browser site settings)"
                : permissionState === "default"
                  ? "Not granted yet"
                  : "Unsupported"}
        </span>
        .{" "}
        {hasVapidPublicKey
          ? "Immediate alerts trigger when TaskManage is open. Closed-app push delivery depends on browser permission and background push service timing."
          : "In-app alerts and browser notifications fire immediately when TaskManage is open or minimized. Configure Web Push keys to also receive alerts when the app is closed."}
      </p>
    </section>
  );
}
