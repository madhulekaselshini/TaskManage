import { prisma } from "@/lib/prisma";
import { sendImmediateTaskReminder } from "@/lib/push-reminders";
import { sendImmediateTaskEmailReminder } from "@/lib/task-email-reminders";

/**
 * Deliver both push and email due-tomorrow reminders for a newly created,
 * updated, or restored task when the user's local reminder window is open.
 */
export async function deliverImmediateTaskReminders({
  task,
  userId,
  timeZone,
  actionLabel = "saved",
}) {
  if (
    !task ||
    task.archived ||
    task.deletedAt ||
    !task.dueDate ||
    !["PENDING", "IN_PROGRESS"].includes(task.status)
  ) {
    return null;
  }

  const [pushResult, emailResult] = await Promise.allSettled([
    sendImmediateTaskReminder({ ...task, userId }),
    sendImmediateTaskEmailReminder(prisma, task, { timeZone }),
  ]);

  let pushWarning = null;
  if (pushResult.status === "rejected") {
    console.error(`Task ${actionLabel}, but its immediate push reminder failed.`, {
      taskId: task.id,
      error:
        pushResult.reason instanceof Error
          ? pushResult.reason.message
          : "Unknown push delivery error.",
    });
    pushWarning = "Task saved, but its reminder notification could not be delivered.";
  } else if (pushResult.value) {
    pushWarning = pushResult.value;
  }

  let emailWarning = null;
  if (emailResult.status === "rejected") {
    console.error(`Task ${actionLabel}, but its immediate email reminder failed.`, {
      taskId: task.id,
      errorCode:
        emailResult.reason &&
        typeof emailResult.reason === "object" &&
        "code" in emailResult.reason
          ? emailResult.reason.code
          : "UNKNOWN",
    });
    emailWarning = "Task saved, but its reminder email could not be delivered.";
  }

  if (pushWarning && emailWarning) {
    return "Task saved, but its reminder notifications could not be delivered.";
  }
  return pushWarning || emailWarning || null;
}
