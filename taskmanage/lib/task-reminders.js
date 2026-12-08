import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";
import { addCalendarDays, getLocalDateKey } from "@/lib/weekly-work";

export function getReminderDueDate(
  now = new Date(),
  timeZone = DEFAULT_TIME_ZONE,
) {
  const today = getLocalDateKey(now, timeZone);
  return today ? addCalendarDays(today, 1) : null;
}

export function shouldSendImmediateReminder(
  dueDate,
  now = new Date(),
  timeZone = DEFAULT_TIME_ZONE,
) {
  const timeParts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const hour = Number(timeParts.find(({ type }) => type === "hour")?.value);
  const minute = Number(timeParts.find(({ type }) => type === "minute")?.value);

  return (
    dueDate?.toISOString().slice(0, 10) === getReminderDueDate(now, timeZone) &&
    hour * 60 + minute >= 8 * 60 + 30
  );
}

export function buildReminderNotification({ title, dueDate }) {
  const formattedDate = new Date(`${dueDate}T00:00:00.000Z`).toLocaleDateString(
    undefined,
    {
      timeZone: "UTC",
      year: "numeric",
      month: "short",
      day: "numeric",
    },
  );

  return {
    title: "Task due tomorrow",
    body: `${title} is due on ${formattedDate}.`,
    url: "/",
  };
}

const allowedPushHosts = [
  "fcm.googleapis.com",
  "push.services.mozilla.com",
  "web.push.apple.com",
  "notify.windows.com",
];

export function isValidPushSubscription(input) {
  if (
    !input ||
    typeof input !== "object" ||
    typeof input.endpoint !== "string" ||
    input.endpoint.length > 2048 ||
    !input.keys ||
    typeof input.keys !== "object" ||
    typeof input.keys.p256dh !== "string" ||
    typeof input.keys.auth !== "string" ||
    input.keys.p256dh.length > 256 ||
    input.keys.auth.length > 256 ||
    !/^[A-Za-z0-9_-]+$/.test(input.keys.p256dh) ||
    !/^[A-Za-z0-9_-]+$/.test(input.keys.auth)
  ) {
    return false;
  }

  let endpoint;
  try {
    endpoint = new URL(input.endpoint);
  } catch {
    return false;
  }

  return (
    endpoint.protocol === "https:" &&
    allowedPushHosts.some(
      (hostname) =>
        endpoint.hostname === hostname ||
        endpoint.hostname.endsWith(`.${hostname}`),
    )
  );
}
