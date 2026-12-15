import { prisma } from "@/lib/prisma";
import { getDeletedTaskCutoff } from "@/lib/deleted-task-retention";
import {
  getTaskUserId,
  taskSelection,
  toTaskResponse,
} from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";
import { deliverImmediateTaskReminders } from "@/lib/immediate-task-reminders";
import { evaluateProjectCompletion } from "@/lib/progression";
import { getUserTimeZone } from "@/lib/user-time-zone";

async function handlePOST(_request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json(
      { error: "Sign in to restore a task." },
      { status: 401 },
    );
  }

  const { id } = await params;
  const timeZone = await getUserTimeZone(userId);
  const cutoff = getDeletedTaskCutoff();
  const result = await prisma.$transaction(async (transaction) => {
    const deletedTask = await transaction.task.findFirst({
      where: { id, userId, deletedAt: { not: null } },
      select: { id: true, deletedAt: true },
    });

    if (!deletedTask) {
      return { status: "not-found" };
    }

    if (deletedTask.deletedAt <= cutoff) {
      await transaction.task.deleteMany({
        where: { id, userId, deletedAt: { lte: cutoff } },
      });
      return { status: "expired" };
    }

    const restored = await transaction.task.updateMany({
      where: { id, userId, deletedAt: { gt: cutoff } },
      data: { deletedAt: null },
    });
    if (restored.count === 0) {
      return { status: "expired" };
    }

    const task = await transaction.task.findFirst({
      where: { id, userId, deletedAt: null },
      select: taskSelection,
    });
    if (!task) {
      return { status: "restored" };
    }

    await transaction.taskActivity.create({
      data: {
        action: "TASK_RESTORED",
        taskTitle: task.title,
        taskId: task.id,
        userId,
      },
    });

    const progression = await evaluateProjectCompletion(transaction, {
      userId,
      projectIds: [task.projectId],
      timeZone,
    });

    return { status: "restored", task, progression };
  });

  if (result.status === "not-found") {
    return Response.json({ error: "Deleted task not found." }, { status: 404 });
  }
  if (result.status === "expired") {
    return Response.json(
      { error: "This task's 24-hour restore period has expired." },
      { status: 410 },
    );
  }
  if (!result.task) {
    return Response.json({ error: "Could not restore this task." }, { status: 500 });
  }

  const reminderWarning = await deliverImmediateTaskReminders({
    task: result.task,
    userId,
    timeZone,
    actionLabel: "restored",
  });

  return Response.json({
    task: toTaskResponse(result.task),
    ...(result.progression ? { progression: result.progression } : {}),
    ...(reminderWarning ? { reminderWarning } : {}),
  });
}

export const POST = withJsonErrorHandling(handlePOST);
