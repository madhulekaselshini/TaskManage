import { prisma } from "@/lib/prisma";
import { sendImmediateTaskReminder } from "@/lib/push-reminders";
import { getTaskUserId, readJsonBody, toTaskResponse } from "@/lib/task-api";
import { getNextTaskDueDate } from "@/lib/task-recurrence";
import { validateTaskInput } from "@/lib/task-validation";

const taskSelection = {
  id: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  frequency: true,
  dueDate: true,
  createdAt: true,
};

export async function GET(_request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to view this task." }, { status: 401 });
  }

  const { id } = await params;
  const task = await prisma.task.findFirst({
    where: { id, userId },
    select: taskSelection,
  });

  if (!task) {
    return Response.json({ error: "Task not found." }, { status: 404 });
  }

  return Response.json({ task: toTaskResponse(task) });
}

export async function PATCH(request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to update a task." }, { status: 401 });
  }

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
    where: { id, userId },
    select: { dueDate: true, status: true, frequency: true },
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
  const shouldResetReminder = dueDateChanged || taskReopened;
  const createsNextOccurrence =
    existingTask.status !== "COMPLETED" &&
    validation.data.status === "COMPLETED" &&
    updatedFrequency !== "NONE";

  const { task, nextTask } = await prisma.$transaction(async (transaction) => {
    const result = await transaction.task.updateMany({
      where: {
        id,
        userId,
        ...(createsNextOccurrence ? { status: existingTask.status } : {}),
      },
      data: {
        ...validation.data,
        ...(shouldResetReminder ? { reminderSentFor: null } : {}),
      },
    });

    if (result.count === 0) {
      return {
        task: await transaction.task.findFirst({
          where: { id, userId },
          select: taskSelection,
        }),
        nextTask: null,
      };
    }

    const completedTask = await transaction.task.findFirst({
      where: { id, userId },
      select: taskSelection,
    });

    if (!completedTask || !createsNextOccurrence) {
      return { task: completedTask, nextTask: null };
    }

    const nextTask = await transaction.task.create({
      data: {
        title: completedTask.title,
        description: completedTask.description,
        status: "PENDING",
        priority: completedTask.priority,
        frequency: completedTask.frequency,
        dueDate: getNextTaskDueDate(completedTask.frequency),
        userId,
      },
      select: taskSelection,
    });

    return { task: completedTask, nextTask };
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
    ...(reminderWarning ? { reminderWarning } : {}),
  });
}

export async function DELETE(_request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to delete a task." }, { status: 401 });
  }

  const { id } = await params;
  const result = await prisma.task.deleteMany({ where: { id, userId } });

  if (result.count === 0) {
    return Response.json({ error: "Task not found." }, { status: 404 });
  }

  return new Response(null, { status: 204 });
}
