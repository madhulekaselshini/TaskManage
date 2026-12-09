import { prisma } from "@/lib/prisma";
import { sendImmediateTaskReminder } from "@/lib/push-reminders";
import { getTaskUserId, readJsonBody, toTaskResponse } from "@/lib/task-api";
import { getNextTaskDueDate } from "@/lib/task-recurrence";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { withJsonErrorHandling } from "@/lib/api-route";
import { validateTaskInput } from "@/lib/task-validation";

const taskSelection = {
  id: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  frequency: true,
  dueDate: true,
  completedAt: true,
  createdAt: true,
};

async function handleGET(_request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to view this task." }, { status: 401 });
  }

  const { id } = await params;
  const task = await prisma.task.findFirst({
    where: { id, userId, deletedAt: null },
    select: taskSelection,
  });

  if (!task) {
    return Response.json({ error: "Task not found." }, { status: 404 });
  }

  return Response.json({ task: toTaskResponse(task) });
}

async function handlePATCH(request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to update a task." }, { status: 401 });
  }

  const timeZone = await getUserTimeZone(userId);

  const { id } = await params;
  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }

  const validation = validateTaskInput(body.data, { partial: true });
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  const existingTask = await prisma.task.findFirst({
    where: { id, userId, deletedAt: null },
    select: {
      dueDate: true,
      status: true,
      frequency: true,
      recurrenceOccurrences: {
        where: { status: "PENDING", deletedAt: null },
        take: 1,
        select: { id: true },
      },
    },
  });
  if (!existingTask) {
    return Response.json({ error: "Task not found." }, { status: 404 });
  }

  const dueDateChanged =
    Object.hasOwn(validation.data, "dueDate") &&
    existingTask.dueDate?.toISOString().slice(0, 10) !==
      validation.data.dueDate?.toISOString().slice(0, 10);
  const updatedDueDate = Object.hasOwn(validation.data, "dueDate")
    ? validation.data.dueDate
    : existingTask.dueDate;
  const updatedFrequency = validation.data.frequency ?? existingTask.frequency;
  if (updatedFrequency !== "NONE" && !updatedDueDate) {
    return Response.json(
      { error: "Set a due date for a repeating task." },
      { status: 400 },
    );
  }

  const taskReopened =
    existingTask.status === "COMPLETED" &&
    Object.hasOwn(validation.data, "status") &&
    validation.data.status !== "COMPLETED";
  const taskMarkedComplete =
    existingTask.status !== "COMPLETED" &&
    validation.data.status === "COMPLETED";
  const shouldResetReminder = dueDateChanged || taskReopened;
  const createsNextOccurrence =
    existingTask.status !== "COMPLETED" &&
    validation.data.status === "COMPLETED" &&
    updatedFrequency !== "NONE";

  const { task, nextTask, removedNextTaskId } = await prisma.$transaction(async (transaction) => {
    const result = await transaction.task.updateMany({
      where: {
        id,
        userId,
        deletedAt: null,
        ...(createsNextOccurrence ? { status: existingTask.status } : {}),
      },
      data: {
        ...validation.data,
        ...(taskMarkedComplete ? { completedAt: new Date() } : {}),
        ...(taskReopened ? { completedAt: null } : {}),
        ...(shouldResetReminder ? { reminderSentFor: null } : {}),
      },
    });

    if (result.count === 0) {
      return {
        task: await transaction.task.findFirst({
          where: { id, userId, deletedAt: null },
          select: taskSelection,
        }),
        nextTask: null,
        removedNextTaskId: null,
      };
    }

    let removedNextTaskId = null;
    if (taskReopened && existingTask.recurrenceOccurrences[0]) {
      const occurrence = existingTask.recurrenceOccurrences[0];
      const deletion = await transaction.task.deleteMany({
        where: {
          id: occurrence.id,
          recurrenceParentId: id,
          userId,
          status: "PENDING",
          deletedAt: null,
        },
      });
      if (deletion.count > 0) {
        removedNextTaskId = occurrence.id;
      }
    }

    const completedTask = await transaction.task.findFirst({
      where: { id, userId, deletedAt: null },
      select: taskSelection,
    });

    if (!completedTask) {
      return { task: null, nextTask: null, removedNextTaskId };
    }

    await transaction.taskActivity.create({
      data: {
        action: taskMarkedComplete
          ? "TASK_COMPLETED"
          : taskReopened
            ? "TASK_REOPENED"
            : "TASK_UPDATED",
        taskTitle: completedTask.title,
        userId,
      },
    });

    if (!createsNextOccurrence) {
      return { task: completedTask, nextTask: null, removedNextTaskId };
    }

    const nextTask = await transaction.task.create({
      data: {
        title: completedTask.title,
        description: completedTask.description,
        status: "PENDING",
        priority: completedTask.priority,
        frequency: completedTask.frequency,
        dueDate: getNextTaskDueDate(
          completedTask.frequency,
          completedTask.dueDate,
          completedTask.completedAt,
          timeZone,
        ),
        recurrenceParentId: completedTask.id,
        userId,
      },
      select: taskSelection,
    });

    await transaction.taskActivity.create({
      data: {
        action: "NEXT_OCCURRENCE_CREATED",
        taskTitle: nextTask.title,
        userId,
      },
    });

    return { task: completedTask, nextTask, removedNextTaskId };
  });

  if (!task) {
    return Response.json({ error: "Task not found." }, { status: 404 });
  }

  let reminderWarning = null;
  const reminderTarget = nextTask ?? (shouldResetReminder ? task : null);
  if (reminderTarget) {
    try {
      reminderWarning = await sendImmediateTaskReminder({
        ...reminderTarget,
        userId,
      });
    } catch (error) {
      console.error("Task updated, but its immediate reminder failed.", {
        taskId: reminderTarget.id,
        error: error instanceof Error ? error.message : "Unknown push delivery error.",
      });
      reminderWarning = "Task saved, but its reminder notification could not be delivered.";
    }
  }

  return Response.json({
    task: toTaskResponse(task),
    ...(nextTask ? { nextTask: toTaskResponse(nextTask) } : {}),
    ...(removedNextTaskId ? { removedNextTaskId } : {}),
    ...(reminderWarning ? { reminderWarning } : {}),
  });
}

async function handleDELETE(_request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to delete a task." }, { status: 401 });
  }

  const { id } = await params;
  const deletedTask = await prisma.$transaction(async (transaction) => {
    const task = await transaction.task.findFirst({
      where: { id, userId, deletedAt: null },
      select: { title: true },
    });
    if (!task) {
      return null;
    }

    const deletedAt = new Date();
    const result = await transaction.task.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt },
    });
    if (result.count === 0) {
      return null;
    }

    await transaction.taskActivity.create({
      data: {
        action: "TASK_DELETED",
        taskTitle: task.title,
        userId,
      },
    });

    return task;
  });

  if (!deletedTask) {
    return Response.json({ error: "Task not found." }, { status: 404 });
  }

  return new Response(null, { status: 204 });
}

export const GET = withJsonErrorHandling(handleGET);
export const PATCH = withJsonErrorHandling(handlePATCH);
export const DELETE = withJsonErrorHandling(handleDELETE);
