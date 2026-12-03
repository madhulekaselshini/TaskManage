const reminderTimeZone = "Asia/Kolkata";

export function getReminderDueDate(now = new Date()) {
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: reminderTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const parts = Object.fromEntries(dateParts.map(({ type, value }) => [type, value]));
  const tomorrow = new Date(
    Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + 1),
  );

  return tomorrow.toISOString().slice(0, 10);
}

export function buildReminderNotification({ title, dueDate }) {
  const formattedDate = new Date(`${dueDate}T00:00:00.000Z`).toLocaleDateString(
    "en-IN",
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
