import { prisma } from "@/lib/prisma";
import { getDeletedTaskCutoff } from "@/lib/deleted-task-retention";
import { sendTaskPushReminder } from "@/lib/push-reminders";
import { shouldSendImmediateReminder } from "@/lib/task-reminders";

export const dynamic = "force-dynamic";

const reminderStatuses = ["PENDING", "IN_PROGRESS"];

export async function GET(request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return Response.json({ error: "CRON_SECRET is not configured." }, { status: 500 });
  }
  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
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
  const candidates = await prisma.task.findMany({
    where: {
      deletedAt: null,
      dueDate: { not: null },
      reminderSentFor: null,
      status: { in: reminderStatuses },
      user: {
        is: {
          pushSubscriptions: { some: { taskRemindersEnabled: true } },
        },
      },
    },
    select: {
      id: true,
      title: true,
      dueDate: true,
      userId: true,
      user: { select: { timeZone: true } },
    },
  });
  const tasks = candidates.filter((task) =>
    shouldSendImmediateReminder(task.dueDate, now, task.user.timeZone),
  );

  let sent = 0;
  let failed = 0;

  for (const task of tasks) {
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
      if (
        result.failed > 0 ||
        (result.delivered === 0 && !result.alreadySent)
      ) {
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

  if (failed > 0) {
    return Response.json(
      { sent, failed, expiredDeletedTasks: expiredTasks.count },
      { status: 500 },
    );
  }

  return Response.json({
    sent,
    failed,
    expiredDeletedTasks: expiredTasks.count,
  });
}
