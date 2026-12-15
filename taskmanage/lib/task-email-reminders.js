import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import { DEFAULT_TIME_ZONE, isValidTimeZone } from "./time-zone.js";
import { addCalendarDays, getLocalDateKey } from "./weekly-work.js";

const reminderStatuses = ["PENDING", "IN_PROGRESS"];
const claimLeaseMs = 10 * 60 * 1000;

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getDateKey(date) {
  return date instanceof Date ? date.toISOString().slice(0, 10) : "";
}

export function isTaskDueTomorrowForUser(task, now = new Date()) {
  if (!task?.dueDate || !task.user?.timeZone) return false;
  const timeZone = isValidTimeZone(task.user.timeZone)
    ? task.user.timeZone
    : DEFAULT_TIME_ZONE;
  const localToday = getLocalDateKey(now, timeZone);
  return getDateKey(task.dueDate) === addCalendarDays(localToday, 1);
}

export function isTaskEmailReminderDueForUser(task, now = new Date()) {
  if (!isTaskDueTomorrowForUser(task, now)) return false;

  const timeZone = isValidTimeZone(task.user.timeZone)
    ? task.user.timeZone
    : DEFAULT_TIME_ZONE;
  const timeParts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const localHour = Number(
    timeParts.find(({ type }) => type === "hour")?.value,
  );

  return localHour >= 9;
}

export function hasTaskEmailReminderEnv(environment = process.env) {
  return ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"]
    .every((name) => Boolean(environment[name]?.trim()));
}

export function getTaskEmailReminderConfig(environment = process.env) {
  const missing = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"]
    .filter((name) => !environment[name]?.trim());
  if (missing.length > 0) {
    throw new Error(`Missing email reminder configuration: ${missing.join(", ")}.`);
  }

  const port = Number(environment.SMTP_PORT.trim());
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT must be a valid TCP port.");
  }

  return {
    host: environment.SMTP_HOST.trim(),
    port,
    secure: port === 465,
    user: environment.SMTP_USER.trim(),
    pass: environment.SMTP_PASS.trim(),
    from: environment.SMTP_FROM.trim(),
  };
}

export function createTaskReminderTransporter(environment = process.env) {
  const config = getTaskEmailReminderConfig(environment);
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 60_000,
  });
}

export function getTaskManageUrl(environment = process.env) {
  const configuredUrl =
    environment.APP_URL ||
    environment.AUTH_URL ||
    environment.NEXTAUTH_URL ||
    environment.VERCEL_PROJECT_PRODUCTION_URL ||
    environment.VERCEL_URL;
  const normalizedUrl = configuredUrl
    ? /^[a-z][a-z\d+.-]*:\/\//i.test(configuredUrl)
      ? configuredUrl
      : `https://${configuredUrl}`
    : "http://localhost:3000";

  return new URL("/", normalizedUrl).toString();
}

export function buildTaskDueTomorrowEmail({ title, dueDate, appUrl }) {
  const dueDateKey = getDateKey(dueDate);
  const formattedDate = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(`${dueDateKey}T12:00:00.000Z`));
  const safeTitle = escapeHtml(title);
  const safeDueDate = escapeHtml(formattedDate);
  const safeAppUrl = escapeHtml(appUrl);

  return {
    subject: `Task due tomorrow: ${title}`,
    text: `Reminder: "${title}" is due tomorrow (${formattedDate}).\n\nOpen TaskManage: ${appUrl}`,
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 12px">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px">
          <tr><td style="padding:32px">
            <p style="margin:0 0 8px;color:#2563eb;font-size:14px;font-weight:bold">TaskManage reminder</p>
            <h1 style="margin:0 0 20px;font-size:24px">Task due tomorrow</h1>
            <p style="margin:0 0 8px;color:#475569">Your task</p>
            <p style="margin:0 0 20px;font-size:18px;font-weight:bold">${safeTitle}</p>
            <p style="margin:0 0 24px;color:#475569">Due date: <strong style="color:#0f172a">${safeDueDate}</strong></p>
            <a href="${safeAppUrl}" style="display:inline-block;padding:12px 18px;border-radius:8px;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:bold">Open TaskManage</a>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`,
  };
}

export async function sendTaskDueTomorrowEmail(
  database,
  { taskId, now = new Date(), transporter, from, appUrl },
) {
  const task = await database.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      title: true,
      dueDate: true,
      emailReminderSentFor: true,
      status: true,
      archived: true,
      deletedAt: true,
      userId: true,
      user: { select: { email: true, timeZone: true } },
    },
  });

  if (
    !task ||
    !task.dueDate ||
    !task.user?.email ||
    task.deletedAt ||
    task.archived ||
    !reminderStatuses.includes(task.status) ||
    !isTaskEmailReminderDueForUser(task, now) ||
    getDateKey(task.emailReminderSentFor) === getDateKey(task.dueDate)
  ) {
    return "skipped";
  }

  const claimToken = randomUUID();
  const leaseExpiredBefore = new Date(now.getTime() - claimLeaseMs);
  const claimed = await database.task.updateMany({
    where: {
      id: task.id,
      userId: task.userId,
      dueDate: task.dueDate,
      deletedAt: null,
      archived: false,
      status: { in: reminderStatuses },
      OR: [
        { emailReminderSentFor: null },
        { emailReminderSentFor: { not: task.dueDate } },
      ],
      AND: [
        {
          OR: [
            { emailReminderClaimedAt: null },
            { emailReminderClaimedAt: { lt: leaseExpiredBefore } },
          ],
        },
      ],
    },
    data: {
      emailReminderClaimToken: claimToken,
      emailReminderClaimedAt: now,
    },
  });
  if (claimed.count !== 1) {
    return "skipped";
  }

  const claimedTask = await database.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      title: true,
      dueDate: true,
      emailReminderSentFor: true,
      emailReminderClaimToken: true,
      status: true,
      archived: true,
      deletedAt: true,
      userId: true,
      user: { select: { email: true, timeZone: true } },
    },
  });
  if (
    !claimedTask ||
    claimedTask.emailReminderClaimToken !== claimToken ||
    !claimedTask.dueDate ||
    !claimedTask.user?.email ||
    claimedTask.deletedAt ||
    claimedTask.archived ||
    !reminderStatuses.includes(claimedTask.status) ||
    !isTaskEmailReminderDueForUser(claimedTask, now) ||
    getDateKey(claimedTask.emailReminderSentFor) === getDateKey(claimedTask.dueDate)
  ) {
    await releaseTaskEmailReminderClaim(database, taskId, claimToken);
    return "skipped";
  }

  const currentMessage = buildTaskDueTomorrowEmail({
    title: claimedTask.title,
    dueDate: claimedTask.dueDate,
    appUrl,
  });
  try {
    await transporter.sendMail({
      from,
      to: claimedTask.user.email,
      ...currentMessage,
    });
  } catch (deliveryError) {
    try {
      await releaseTaskEmailReminderClaim(database, taskId, claimToken);
    } catch (releaseError) {
      throw new AggregateError(
        [deliveryError, releaseError],
        "Email delivery failed and its reminder claim could not be released.",
      );
    }
    throw deliveryError;
  }

  const updated = await database.task.updateMany({
    where: {
      id: claimedTask.id,
      userId: claimedTask.userId,
      dueDate: claimedTask.dueDate,
      emailReminderClaimToken: claimToken,
      deletedAt: null,
      archived: false,
      status: { in: reminderStatuses },
      OR: [
        { emailReminderSentFor: null },
        { emailReminderSentFor: { not: claimedTask.dueDate } },
      ],
    },
    data: {
      emailReminderSentFor: claimedTask.dueDate,
      emailReminderClaimToken: null,
      emailReminderClaimedAt: null,
    },
  });
  if (updated.count !== 1) {
    throw new Error(
      "Email was delivered, but its reminder could not be recorded. The claim will expire for retry.",
    );
  }

  return "sent";
}

async function releaseTaskEmailReminderClaim(database, taskId, claimToken) {
  const released = await database.task.updateMany({
    where: { id: taskId, emailReminderClaimToken: claimToken },
    data: {
      emailReminderClaimToken: null,
      emailReminderClaimedAt: null,
    },
  });
  if (released.count !== 1) {
    throw new Error("Could not release the task email reminder claim.");
  }
}

/**
 * Send an immediate due-tomorrow email reminder when SMTP is configured and it is
 * already 9:00 a.m. or later in the task owner's time zone.
 */
export async function sendImmediateTaskEmailReminder(
  database,
  task,
  {
    timeZone = DEFAULT_TIME_ZONE,
    now = new Date(),
    environment = process.env,
    createTransporter = createTaskReminderTransporter,
  } = {},
) {
  if (
    !task?.id ||
    !task.dueDate ||
    task.deletedAt ||
    task.archived ||
    !reminderStatuses.includes(task.status) ||
    !hasTaskEmailReminderEnv(environment)
  ) {
    return "skipped";
  }

  const resolvedTimeZone = isValidTimeZone(timeZone)
    ? timeZone
    : DEFAULT_TIME_ZONE;
  if (
    !isTaskEmailReminderDueForUser(
      { dueDate: task.dueDate, user: { timeZone: resolvedTimeZone } },
      now,
    )
  ) {
    return "skipped";
  }

  const config = getTaskEmailReminderConfig(environment);
  const transporter = createTransporter(environment);
  try {
    return await sendTaskDueTomorrowEmail(database, {
      taskId: task.id,
      now,
      transporter,
      from: config.from,
      appUrl: getTaskManageUrl(environment),
    });
  } finally {
    transporter.close?.();
  }
}
