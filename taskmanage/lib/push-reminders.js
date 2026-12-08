import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "@/lib/prisma";
import {
  buildReminderNotification,
  shouldSendImmediateReminder,
} from "@/lib/task-reminders";
import { getUserTimeZone } from "@/lib/user-time-zone";

export async function sendTaskPushReminder({
  taskId,
  userId,
  title,
  dueDate,
}) {
  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId, taskRemindersEnabled: true },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  if (subscriptions.length === 0) {
    return { delivered: 0, failed: 0 };
  }

  const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT;
  if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
    throw new Error("Web push is not configured.");
  }
  setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  const claim = await prisma.task.updateMany({
    where: {
      id: taskId,
      userId,
      deletedAt: null,
      dueDate,
      reminderSentFor: null,
      status: { in: ["PENDING", "IN_PROGRESS"] },
    },
    data: { reminderSentFor: dueDate },
  });
  if (claim.count === 0) {
    return { delivered: 0, failed: 0, alreadySent: true };
  }

  const dueDateValue = dueDate.toISOString().slice(0, 10);
  const payload = JSON.stringify(
    buildReminderNotification({ title, dueDate: dueDateValue }),
  );
  let delivered = 0;
  let failed = 0;

  for (const subscription of subscriptions) {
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
          where: { id: subscription.id, userId },
        });
        continue;
      }

      failed += 1;
      console.error("TaskManage push reminder failed.", {
        taskId,
        subscriptionId: subscription.id,
        statusCode: error.statusCode,
      });
    }
  }

  if (delivered === 0) {
    await prisma.task.updateMany({
      where: { id: taskId, userId, dueDate, reminderSentFor: dueDate },
      data: { reminderSentFor: null },
    });
  }

  return { delivered, failed, alreadySent: false };
}

export async function sendImmediateTaskReminder(task) {
  if (
    !task.dueDate ||
    !["PENDING", "IN_PROGRESS"].includes(task.status)
  ) {
    return null;
  }

  const timeZone = await getUserTimeZone(task.userId);
  if (!shouldSendImmediateReminder(task.dueDate, new Date(), timeZone)) {
    return null;
  }

  const result = await sendTaskPushReminder({
    taskId: task.id,
    userId: task.userId,
    title: task.title,
    dueDate: task.dueDate,
  });
  if (result.alreadySent) {
    return null;
  }
  if (result.failed === 0) {
    return null;
  }

  if (result.delivered > 0) {
    return "Task saved, but the reminder could not be delivered to every device.";
  }

  return "Task saved, but its reminder notification could not be delivered.";
}
