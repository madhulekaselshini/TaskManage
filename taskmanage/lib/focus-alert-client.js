import { buildFocusCompletionNotification } from "./focus-notifications.js";

const NOTIFIED_SESSIONS_STORAGE_KEY = "taskmanage-notified-focus-sessions";
export const LOCAL_FOCUS_ALERTS_KEY = "taskmanage-focus-browser-alerts";
const notifiedSessionIds = new Set();

function readStoredNotifiedIds() {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.sessionStorage.getItem(NOTIFIED_SESSIONS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function rememberNotifiedSession(sessionId) {
  if (!sessionId) {
    return;
  }

  notifiedSessionIds.add(sessionId);
  if (typeof window === "undefined") {
    return;
  }

  try {
    const existing = readStoredNotifiedIds();
    if (!existing.includes(sessionId)) {
      const next = [...existing.slice(-29), sessionId];
      window.sessionStorage.setItem(
        NOTIFIED_SESSIONS_STORAGE_KEY,
        JSON.stringify(next),
      );
    }
  } catch {
    // Ignore storage quota or privacy mode errors.
  }
}

export function hasNotifiedFocusSession(sessionId) {
  if (!sessionId) {
    return false;
  }

  if (notifiedSessionIds.has(sessionId)) {
    return true;
  }

  return readStoredNotifiedIds().includes(sessionId);
}

export function getLocalFocusAlertPreference() {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    return window.localStorage.getItem(LOCAL_FOCUS_ALERTS_KEY) === "enabled";
  } catch {
    return false;
  }
}

export const FOCUS_NOTIFICATION_CHANGE_EVENT =
  "taskmanage-focus-notification-change";

export function setLocalFocusAlertPreference(enabled) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    if (enabled) {
      window.localStorage.setItem(LOCAL_FOCUS_ALERTS_KEY, "enabled");
    } else {
      window.localStorage.removeItem(LOCAL_FOCUS_ALERTS_KEY);
    }
    window.dispatchEvent(
      new CustomEvent(FOCUS_NOTIFICATION_CHANGE_EVENT, { detail: { enabled } }),
    );
  } catch {
    // Ignore storage errors.
  }
}

async function getReadyServiceWorkerRegistration() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }

  try {
    let registration = await navigator.serviceWorker.getRegistration("/");
    if (!registration) {
      registration = await navigator.serviceWorker.register("/sw.js");
    }

    const ready = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((resolve) => window.setTimeout(() => resolve(null), 1500)),
    ]);

    return ready || registration;
  } catch {
    return null;
  }
}

export async function requestFocusNotificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }

  if (Notification.permission === "granted") {
    getReadyServiceWorkerRegistration().catch(() => {});
    return "granted";
  }

  if (Notification.permission !== "default") {
    return Notification.permission;
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      getReadyServiceWorkerRegistration().catch(() => {});
    }
    return permission;
  } catch {
    return Notification.permission;
  }
}

export async function playFocusCompletionChime() {
  if (typeof window === "undefined") {
    return;
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return;
  }

  try {
    const context = new AudioCtx();
    await context.resume();
    const now = context.currentTime;
    const notes = [
      { frequency: 587.33, start: 0, duration: 0.18 },
      { frequency: 880, start: 0.16, duration: 0.32 },
    ];

    for (const note of notes) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(note.frequency, now + note.start);
      gain.gain.setValueAtTime(0.001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.14, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.start + note.duration,
      );
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now + note.start);
      oscillator.stop(now + note.start + note.duration);
    }

    window.setTimeout(() => {
      context.close().catch(() => {});
    }, 1000);
  } catch {
    // Ignore Web Audio errors when blocked or unsupported.
  }
}

export async function showBrowserFocusNotification(payload) {
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return false;
  }

  const options = {
    body: payload.body,
    icon: "/icon.svg",
    badge: "/icon.svg",
    tag: payload.tag,
    renotify: false,
    requireInteraction: true,
    data: { url: payload.url || "/" },
  };

  try {
    const registration = await getReadyServiceWorkerRegistration();
    if (registration?.showNotification) {
      await registration.showNotification(payload.title, options);
      return true;
    }
  } catch {
    // Fall back to window.Notification below.
  }

  try {
    const notification = new Notification(payload.title, {
      body: payload.body,
      icon: "/icon.svg",
      tag: payload.tag,
      requireInteraction: true,
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function notifyFocusSessionCompleted(session) {
  if (
    !session?.id ||
    !getLocalFocusAlertPreference() ||
    hasNotifiedFocusSession(session.id)
  ) {
    return null;
  }

  rememberNotifiedSession(session.id);
  const payload = buildFocusCompletionNotification(session);
  await playFocusCompletionChime();
  await showBrowserFocusNotification(payload);
  return payload;
}
