import { isIP } from "node:net";
import { pathToFileURL } from "node:url";

const focusEndpointPath = "/api/cron/focus-notifications";
const taskReminderEndpointPath = "/api/cron/task-reminders";

export function getCronEndpointUrls(value) {
  if (typeof value !== "string" || !value || value.trim() !== value) {
    throw new Error("Invalid production cron URL.");
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid production cron URL.");
  }

  const hostname = url.hostname.toLowerCase();
  const normalizedHostname = hostname
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "");
  if (
    url.protocol !== "https:" ||
    !hostname ||
    url.username ||
    url.password ||
    isIP(normalizedHostname) ||
    normalizedHostname === "localhost" ||
    normalizedHostname.endsWith(".localhost") ||
    normalizedHostname.endsWith(".local")
  ) {
    throw new Error("Invalid production cron URL.");
  }

  if (url.pathname.replace(/\/+$/, "") !== focusEndpointPath) {
    throw new Error("Unexpected production cron endpoint.");
  }

  return {
    focusNotificationUrl: new URL(focusEndpointPath, url.origin).toString(),
    taskReminderUrl: new URL(taskReminderEndpointPath, url.origin).toString(),
  };
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  const mode = process.argv[2];
  try {
    const urls = getCronEndpointUrls(process.env.FOCUS_NOTIFICATION_CRON_URL);
    if (mode === "focus") {
      console.log(urls.focusNotificationUrl);
    } else if (mode === "task-reminders") {
      console.log(urls.taskReminderUrl);
    } else {
      throw new Error("Invalid endpoint mode.");
    }
  } catch {
    console.error(
      "FOCUS_NOTIFICATION_CRON_URL must be a public HTTPS URL ending in /api/cron/focus-notifications.",
    );
    process.exitCode = 1;
  }
}
