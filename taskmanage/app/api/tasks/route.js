import { prisma } from "@/lib/prisma";
import { sendImmediateTaskReminder } from "@/lib/push-reminders";
import { getTaskUserId, readJsonBody, toTaskResponse } from "@/lib/task-api";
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

export async function GET() {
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

export async function POST(request) {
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

  const task = await prisma.$transaction(async (transaction) => {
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
        userId,
      },
    });

    if (createdTask.status === "COMPLETED") {
      await transaction.taskActivity.create({
        data: {
          action: "TASK_COMPLETED",
          taskTitle: createdTask.title,
          userId,
        },
      });
    }

    return createdTask;
  });

  let reminderWarning = null;
  try {
    reminderWarning = await sendImmediateTaskReminder({ ...task, userId });
  } catch (error) {
    console.error("Task saved, but its immediate reminder failed.", {
      taskId: task.id,
      error: error instanceof Error ? error.message : "Unknown push delivery error.",
    });
    reminderWarning = "Task saved, but its reminder notification could not be delivered.";
  }

  return Response.json(
    { task: toTaskResponse(task), ...(reminderWarning ? { reminderWarning } : {}) },
    { status: 201 },
  );
}
