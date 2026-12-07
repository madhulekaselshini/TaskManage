"use client";

import { useEffect, useState } from "react";
import { decodeVapidPublicKey } from "@/lib/push-client";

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

export default function FocusNotificationsSetting() {
  const [enabled, setEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadSetting() {
      try {
        if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
          return;
        }
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (!subscription) {
          return;
        }

        const response = await fetch(
          `/api/push-subscriptions?endpoint=${encodeURIComponent(subscription.endpoint)}`,
          { cache: "no-store" },
        );
        const settings = await readResponse(
          response,
          "Could not read focus notification settings.",
        );
        if (active) {
          setEnabled(settings.focusNotificationsEnabled);
        }
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not read focus notification settings.",
          );
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    loadSetting();
    return () => {
      active = false;
    };
  }, []);

  async function updateSetting(event) {
    const nextEnabled = event.target.checked;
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

      const registration = await navigator.serviceWorker.getRegistration("/");
      const currentSubscription =
        await registration?.pushManager.getSubscription();

      if (nextEnabled) {
        const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
        if (!publicKey) {
          throw new Error("Browser notifications are not configured yet.");
        }
        const permission =
          Notification.permission === "default"
            ? await Notification.requestPermission()
            : Notification.permission;
        if (permission !== "granted") {
          throw new Error("Allow notifications in your browser to enable focus alerts.");
        }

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
        await readResponse(response, "Could not enable focus notifications.");
        setEnabled(true);
      } else {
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
          if (!result.retained) {
            await currentSubscription.unsubscribe();
          }
        }
        setEnabled(false);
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

  return (
    <section
      aria-labelledby="focus-notifications-heading"
      className="mt-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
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
            Get a push alert when a focus timer ends, even if TaskManage is closed.
          </p>
        </div>
        <label className="flex shrink-0 items-center gap-3 text-sm font-medium text-slate-700">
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
      {isLoading && (
        <p className="mt-2 text-sm text-slate-500">
          Checking focus notification settings...
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <p className="mt-2 text-xs text-slate-500">
        Alerts depend on browser permission and push-service availability. Delivery may
        normally take about five minutes and can be delayed further.
      </p>
    </section>
  );
}
