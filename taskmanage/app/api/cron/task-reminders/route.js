import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "@/lib/prisma";
import { buildReminderNotification, getReminderDueDate } from "@/lib/task-reminders";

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

  const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT;
  if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
    return Response.json({ error: "Web push is not configured." }, { status: 500 });
  }

  setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  const targetDate = getReminderDueDate();
  const dueDate = new Date(`${targetDate}T00:00:00.000Z`);
  const tasks = await prisma.task.findMany({
    where: {
      dueDate,
      reminderSentFor: null,
      status: { in: reminderStatuses },
      user: { is: { pushSubscriptions: { some: {} } } },
    },
    select: {
      id: true,
      title: true,
      dueDate: true,
      userId: true,
      user: { select: { pushSubscriptions: true } },
    },
  });

  let sent = 0;
  let failed = 0;

  for (const task of tasks) {
    const taskDueDate = task.dueDate.toISOString().slice(0, 10);
    let taskFailed = false;
    let delivered = 0;
    const payload = JSON.stringify(
      buildReminderNotification({ title: task.title, dueDate: taskDueDate }),
    );

    for (const subscription of task.user.pushSubscriptions) {
      try {
        await sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          payload,
          { TTL: 60 * 60 * 24 },
        );
        delivered += 1;
      } catch (error) {
        if (error.statusCode === 404 || error.statusCode === 410) {
          await prisma.pushSubscription.deleteMany({
            where: { id: subscription.id, userId: task.userId },
          });
          continue;
        }

        taskFailed = true;
        console.error("TaskManage push reminder failed.", {
          taskId: task.id,
          subscriptionId: subscription.id,
          statusCode: error.statusCode,
        });
      }
    }

    if (taskFailed || delivered === 0) {
      failed += 1;
      continue;
    }

    await prisma.task.updateMany({
      where: {
        id: task.id,
        userId: task.userId,
        dueDate,
        reminderSentFor: null,
        status: { in: reminderStatuses },
      },
      data: { reminderSentFor: dueDate },
    });
    sent += 1;
  }

  if (failed > 0) {
    return Response.json({ dueDate: targetDate, sent, failed }, { status: 500 });
  }

  return Response.json({ dueDate: targetDate, sent, failed });
}
