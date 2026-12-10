import { timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { prisma } from "@/lib/prisma";
import { getDeletedTaskCutoff } from "@/lib/deleted-task-retention";
import { sendTaskPushReminder } from "@/lib/push-reminders";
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
  const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT;
  if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
    return Response.json({ error: "Web push is not configured." }, { status: 500 });
  }

  const now = new Date();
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

  if (failed > 0) {
    return Response.json(
      {
        sent,
        failed,
        expiredDeletedTasks: expiredTasks.count,
      },
      { status: 500 },
    );
  }

  return Response.json({
    sent,
    failed,
    expiredDeletedTasks: expiredTasks.count,
  });
}

export const GET = withJsonErrorHandling(handleGET);
