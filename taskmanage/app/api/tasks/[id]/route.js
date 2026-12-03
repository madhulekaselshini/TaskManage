import { prisma } from "@/lib/prisma";
import { getTaskUserId, readJsonBody, toTaskResponse } from "@/lib/task-api";
import { validateTaskInput } from "@/lib/task-validation";

const taskSelection = {
  id: true,
  title: true,
  description: true,
  status: true,
  priority: true,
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

  const result = await prisma.task.updateMany({
    where: { id, userId },
    data: {
      ...validation.data,
      ...(Object.hasOwn(validation.data, "dueDate") ? { reminderSentFor: null } : {}),
    },
  });

  if (result.count === 0) {
    return Response.json({ error: "Task not found." }, { status: 404 });
  }

  const task = await prisma.task.findFirst({
    where: { id, userId },
    select: taskSelection,
  });

  if (!task) {
    return Response.json({ error: "Task not found." }, { status: 404 });
  }

  return Response.json({ task: toTaskResponse(task) });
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
