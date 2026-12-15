import { timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { prisma } from "@/lib/prisma";
import { getDeletedTaskCutoff } from "@/lib/deleted-task-retention";
import { sendTaskPushReminder } from "@/lib/push-reminders";
import {
  addCalendarDays,
  getLocalDateKey,
} from "@/lib/weekly-work";
import {
  createTaskReminderTransporter,
  getTaskEmailReminderConfig,
  getTaskManageUrl,
  isTaskEmailReminderDueForUser,
  sendTaskDueTomorrowEmail,
} from "@/lib/task-email-reminders";
import { shouldSendImmediateReminder } from "@/lib/task-reminders";
import { withJsonErrorHandling } from "@/lib/api-route";

export const dynamic = "force-dynamic";

const reminderStatuses = ["PENDING", "IN_PROGRESS"];
const batchSize = 100;

function hasValidCronAuthorization(request, cronSecret) {
  const expected = Buffer.from(`Bearer ${cronSecret}`, "utf8");
  const provided = Buffer.from(request.headers.get("authorization") ?? "", "utf8");
  return (
    expected.length === provided.length &&
    timingSafeEqual(expected, provided)
  );
}

async function handleGET(request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return Response.json({ error: "CRON_SECRET is not configured." }, { status: 500 });
  }
  if (!hasValidCronAuthorization(request, cronSecret)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const expiredTasks = await prisma.task.deleteMany({
    where: { deletedAt: { lte: getDeletedTaskCutoff() } },
  });

  const now = new Date();
  let emailSent = 0;
  let emailFailed = 0;
  let emailTransporter = null;
  let emailFrom = "";
  let appUrl = "";
  try {
    const config = getTaskEmailReminderConfig();
    emailTransporter = createTaskReminderTransporter();
    emailFrom = config.from;
    appUrl = getTaskManageUrl();
  } catch (error) {
    emailFailed += 1;
    console.error("Task email reminders are not configured.", {
      error: error instanceof Error ? error.message : "Invalid SMTP configuration.",
    });
  }

  if (emailTransporter) {
    const utcToday = getLocalDateKey(now, "UTC");
    const candidateStart = addCalendarDays(utcToday, -1);
    const candidateEnd = addCalendarDays(utcToday, 3);
    let lastId = null;

    try {
      while (true) {
        const candidates = await prisma.task.findMany({
          where: {
            ...(lastId ? { id: { gt: lastId } } : {}),
            deletedAt: null,
            archived: false,
            dueDate: {
              gte: new Date(`${candidateStart}T00:00:00.000Z`),
              lt: new Date(`${candidateEnd}T00:00:00.000Z`),
            },
            status: { in: reminderStatuses },
          },
          orderBy: { id: "asc" },
          take: batchSize,
          select: {
            id: true,
            dueDate: true,
            emailReminderSentFor: true,
            user: { select: { timeZone: true } },
          },
        });
        if (candidates.length === 0) break;
        lastId = candidates[candidates.length - 1].id;

        for (const candidate of candidates) {
          if (
            !isTaskEmailReminderDueForUser(
              { dueDate: candidate.dueDate, user: candidate.user },
              now,
            ) ||
            candidate.emailReminderSentFor?.getTime() === candidate.dueDate.getTime()
          ) {
            continue;
          }

          try {
            const result = await sendTaskDueTomorrowEmail(prisma, {
              taskId: candidate.id,
              now,
              transporter: emailTransporter,
              from: emailFrom,
              appUrl,
            });
            if (result === "sent") emailSent += 1;
          } catch (error) {
            emailFailed += 1;
            console.error("Task email reminder delivery failed.", {
              taskId: candidate.id,
              errorCode:
                error && typeof error === "object" && "code" in error
                  ? error.code
                  : "UNKNOWN",
            });
          }
        }

        if (candidates.length < batchSize) break;
      }
    } catch (error) {
      emailFailed += 1;
      console.error("Task email reminder scan failed.", {
        errorCode:
          error && typeof error === "object" && "code" in error
            ? error.code
            : "UNKNOWN",
      });
    } finally {
      emailTransporter.close?.();
    }
  }

  const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT;
  if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
    return Response.json(
      {
        error: "Web push is not configured.",
        emailSent,
        emailFailed,
        expiredDeletedTasks: expiredTasks.count,
      },
      { status: 500 },
    );
  }

  const utcToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const candidateEnd = new Date(utcToday.getTime() + 3 * 24 * 60 * 60 * 1000);
  let sent = 0;
  let failed = 0;

  let lastId = null;
  while (true) {
    const candidates = await prisma.task.findMany({
      where: {
        ...(lastId ? { id: { gt: lastId } } : {}),
        deletedAt: null,
        archived: false,
        dueDate: { gte: utcToday, lt: candidateEnd },
        reminderSentFor: null,
        status: { in: reminderStatuses },
        user: {
          is: {
            pushSubscriptions: { some: { taskRemindersEnabled: true } },
          },
        },
      },
      orderBy: { id: "asc" },
      take: batchSize,
      select: {
        id: true,
        title: true,
        dueDate: true,
        userId: true,
        user: { select: { timeZone: true } },
      },
    });
    if (candidates.length === 0) {
      break;
    }
    lastId = candidates[candidates.length - 1].id;

    for (const task of candidates) {
      if (!shouldSendImmediateReminder(task.dueDate, now, task.user.timeZone)) {
        continue;
      }

      try {
        const result = await sendTaskPushReminder({
          taskId: task.id,
          userId: task.userId,
          title: task.title,
          dueDate: task.dueDate,
        });
        if (result.delivered > 0) {
          sent += 1;
        }
        if (result.failed > 0) {
          failed += 1;
        }
      } catch (error) {
        failed += 1;
        console.error("TaskManage push reminder failed.", {
          taskId: task.id,
          error: error instanceof Error ? error.message : "Unknown push delivery error.",
        });
      }
    }

    if (candidates.length < batchSize) {
      break;
    }
  }

  if (failed > 0 || emailFailed > 0) {
    return Response.json(
      {
        sent,
        failed,
        emailSent,
        emailFailed,
        expiredDeletedTasks: expiredTasks.count,
      },
      { status: 500 },
    );
  }

  return Response.json({
    sent,
    failed,
    emailSent,
    emailFailed,
    expiredDeletedTasks: expiredTasks.count,
  });
}

export const GET = withJsonErrorHandling(handleGET);
