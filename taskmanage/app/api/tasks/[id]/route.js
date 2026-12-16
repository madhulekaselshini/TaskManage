import { prisma } from "@/lib/prisma";
import { deliverImmediateTaskReminders } from "@/lib/immediate-task-reminders";
import {
  getTaskUserId,
  readJsonBody,
  taskSelection,
  toTaskResponse,
  verifyTaskLinkOwnership,
} from "@/lib/task-api";
import { getNextTaskDueDate } from "@/lib/task-recurrence";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { withJsonErrorHandling } from "@/lib/api-route";
import { validateTaskInput } from "@/lib/task-validation";
import { awardTaskCompletion, evaluateProjectCompletion, reverseTaskCompletion } from "@/lib/progression";

function mergeProgression(base, extra) {
  if (!extra) return base;
  return {
    ...extra,
    xpDelta: (base?.xpDelta || 0) + extra.xpDelta,
    levelBefore: base?.levelBefore || extra.levelBefore,
    levelUp: extra.level > (base?.levelBefore || extra.levelBefore),
    newAchievements: [...(base?.newAchievements || []), ...(extra.newAchievements || [])],
  };
}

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

  const ownership = await verifyTaskLinkOwnership(prisma, userId, validation.data);
  if (ownership.error) {
    return Response.json({ error: ownership.error }, { status: 400 });
  }

  const existingTask = await prisma.task.findFirst({
    where: { id, userId, deletedAt: null },
    select: {
      dueDate: true,
      status: true,
      projectId: true,
      frequency: true,
      recurrenceWeekdays: true,
      archived: true,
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
  const updatedFrequency = validation.data.frequency ?? existingTask.frequency;
  const updatedWeekdays = Object.hasOwn(validation.data, "recurrenceWeekdays")
    ? validation.data.recurrenceWeekdays
    : existingTask.recurrenceWeekdays;

  if (updatedFrequency === "CUSTOM" && updatedWeekdays.length === 0) {
    return Response.json(
      { error: "Select at least one weekday for a custom repeating task." },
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
  const archiveChanged =
    Object.hasOwn(validation.data, "archived") &&
    validation.data.archived !== existingTask.archived;
  const shouldResetReminder = dueDateChanged || taskReopened;
  const updatedArchived = Object.hasOwn(validation.data, "archived")
    ? validation.data.archived
    : existingTask.archived;
  const createsNextOccurrence =
    existingTask.status !== "COMPLETED" &&
    validation.data.status === "COMPLETED" &&
    updatedFrequency !== "NONE" &&
    !updatedArchived;

  const { task, nextTask, removedNextTaskId, progression } = await prisma.$transaction(async (transaction) => {
    const result = await transaction.task.updateMany({
      where: {
        id,
        userId,
        deletedAt: null,
        ...(taskMarkedComplete || taskReopened ? { status: existingTask.status } : {}),
      },
      data: {
        ...validation.data,
        ...(taskMarkedComplete ? { completedAt: new Date() } : {}),
        ...(taskReopened ? { completedAt: null } : {}),
        ...(shouldResetReminder ? { reminderSentFor: null } : {}),
        ...(dueDateChanged
          ? {
              emailReminderSentFor: null,
              emailReminderSentSlots: [],
              emailReminderClaimToken: null,
              emailReminderClaimedAt: null,
            }
          : {}),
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
        progression: null,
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
      return { task: null, nextTask: null, removedNextTaskId, progression: null };
    }

    let progression = taskMarkedComplete
      ? await awardTaskCompletion(transaction, { userId, task: completedTask, timeZone, completedAt: completedTask.completedAt })
      : taskReopened
        ? await reverseTaskCompletion(transaction, { userId, taskId: completedTask.id, timeZone })
        : null;
    const activityAction = taskMarkedComplete
      ? "TASK_COMPLETED"
      : taskReopened
        ? "TASK_REOPENED"
        : archiveChanged
          ? completedTask.archived
            ? "TASK_ARCHIVED"
            : "TASK_UNARCHIVED"
          : "TASK_UPDATED";

    await transaction.taskActivity.create({
      data: {
        action: activityAction,
        taskTitle: completedTask.title,
        taskId: completedTask.id,
        userId,
      },
    });

    if (!createsNextOccurrence) {
      const projectProgression = await evaluateProjectCompletion(transaction, {
        userId,
        projectIds: [existingTask.projectId, completedTask.projectId, validation.data.projectId],
        timeZone,
      });
      progression = mergeProgression(progression, projectProgression);
      return { task: completedTask, nextTask: null, removedNextTaskId, progression };
    }

    const nextTask = await transaction.task.create({
      data: {
        title: completedTask.title,
        description: completedTask.description,
        status: "PENDING",
        priority: completedTask.priority,
        frequency: completedTask.frequency,
        recurrenceWeekdays: completedTask.recurrenceWeekdays,
        difficulty: completedTask.difficulty,
        targetValue: completedTask.targetValue,
        unit: completedTask.unit,
        projectId: completedTask.projectId,
        goalId: completedTask.goalId,
        dueDate: getNextTaskDueDate(
          completedTask.frequency,
          completedTask.dueDate,
          completedTask.completedAt,
          timeZone,
          completedTask.recurrenceWeekdays,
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
        taskId: nextTask.id,
        userId,
      },
    });

    const projectProgression = await evaluateProjectCompletion(transaction, {
      userId,
      projectIds: [existingTask.projectId, completedTask.projectId, validation.data.projectId],
      timeZone,
    });
    progression = mergeProgression(progression, projectProgression);

    return { task: completedTask, nextTask, removedNextTaskId, progression };
  });

  if (!task) {
    return Response.json({ error: "Task not found." }, { status: 404 });
  }

  const becameUnarchived = archiveChanged && !task.archived;
  const reminderTarget =
    nextTask ??
    ((shouldResetReminder || becameUnarchived) && !task.archived ? task : null);
  const reminderWarning = reminderTarget
    ? await deliverImmediateTaskReminders({
        task: reminderTarget,
        userId,
        timeZone,
        actionLabel: "updated",
      })
    : null;

  return Response.json({
    task: toTaskResponse(task),
    ...(progression ? { progression } : {}),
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
  const timeZone = await getUserTimeZone(userId);
  const result = await prisma.$transaction(async (transaction) => {
    const task = await transaction.task.findFirst({
      where: { id, userId, deletedAt: null },
      select: { id: true, title: true, projectId: true },
    });
    if (!task) {
      return { task: null, progression: null };
    }

    const deletedAt = new Date();
    const result = await transaction.task.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt },
    });
    if (result.count === 0) {
      return { task: null, progression: null };
    }

    await transaction.taskActivity.create({
      data: {
        action: "TASK_DELETED",
        taskTitle: task.title,
        taskId: id,
        userId,
      },
    });

    const progression = await evaluateProjectCompletion(transaction, {
      userId,
      projectIds: [task.projectId],
      timeZone,
    });
    return { task, progression };
  });

  if (!result.task) {
    return Response.json({ error: "Task not found." }, { status: 404 });
  }

  return Response.json({ deleted: true, ...(result.progression ? { progression: result.progression } : {}) });
}

export const GET = withJsonErrorHandling(handleGET);
export const PATCH = withJsonErrorHandling(handlePATCH);
export const DELETE = withJsonErrorHandling(handleDELETE);
