import { prisma } from "@/lib/prisma";
import { sendImmediateTaskReminder } from "@/lib/push-reminders";
import {
  getTaskUserId,
  readJsonBody,
  taskSelection,
  toTaskResponse,
  verifyTaskLinkOwnership,
} from "@/lib/task-api";
import { validateTaskInput } from "@/lib/task-validation";
import { withJsonErrorHandling } from "@/lib/api-route";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { awardTaskCompletion, evaluateProjectCompletion } from "@/lib/progression";

async function handleGET() {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to view your tasks." }, { status: 401 });
  }

  const tasks = await prisma.task.findMany({
    where: { userId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: taskSelection,
  });

  return Response.json({ tasks: tasks.map(toTaskResponse) });
}

async function handlePOST(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to create a task." }, { status: 401 });
  }

  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }

  const validation = validateTaskInput(body.data);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  const ownership = await verifyTaskLinkOwnership(prisma, userId, validation.data);
  if (ownership.error) {
    return Response.json({ error: ownership.error }, { status: 400 });
  }

  const timeZone = await getUserTimeZone(userId);
  const result = await prisma.$transaction(async (transaction) => {
    const createdTask = await transaction.task.create({
      data: {
        ...validation.data,
        ...(validation.data.status === "COMPLETED"
          ? { completedAt: new Date() }
          : {}),
        userId,
      },
      select: taskSelection,
    });

    await transaction.taskActivity.create({
      data: {
        action: "TASK_CREATED",
        taskTitle: createdTask.title,
        taskId: createdTask.id,
        userId,
      },
    });

    if (createdTask.status === "COMPLETED") {
      let progression = await awardTaskCompletion(transaction, {
        userId,
        task: createdTask,
        timeZone,
        completedAt: createdTask.completedAt,
      });
      const projectProgression = await evaluateProjectCompletion(transaction, {
        userId,
        projectIds: [createdTask.projectId],
        timeZone,
      });
      if (projectProgression) {
        progression = {
          ...projectProgression,
          xpDelta: progression.xpDelta + projectProgression.xpDelta,
          levelBefore: progression.levelBefore,
          levelUp: projectProgression.level > progression.levelBefore,
        };
      }
      await transaction.taskActivity.create({
        data: {
          action: "TASK_COMPLETED",
          taskTitle: createdTask.title,
          taskId: createdTask.id,
          userId,
        },
      });
      return { task: createdTask, progression };
    }

    return { task: createdTask, progression: null };
  });
  const { task, progression } = result;

  let reminderWarning = null;
  if (!task.archived) {
    try {
      reminderWarning = await sendImmediateTaskReminder({ ...task, userId });
    } catch (error) {
      console.error("Task saved, but its immediate reminder failed.", {
        taskId: task.id,
        error: error instanceof Error ? error.message : "Unknown push delivery error.",
      });
      reminderWarning = "Task saved, but its reminder notification could not be delivered.";
    }
  }

  return Response.json(
    { task: toTaskResponse(task), ...(progression ? { progression } : {}), ...(reminderWarning ? { reminderWarning } : {}) },
    { status: 201 },
  );
}

export const GET = withJsonErrorHandling(handleGET);
export const POST = withJsonErrorHandling(handlePOST);
