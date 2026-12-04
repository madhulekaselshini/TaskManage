import { auth } from "../auth.js";

export async function getTaskUserId() {
  const session = await auth();
  return typeof session?.user?.id === "string" ? session.user.id : null;
}

export async function readJsonBody(request) {
  try {
    return { data: await request.json() };
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { error: "Request body must be valid JSON." };
    }

    throw error;
  }
}

export function toTaskResponse(task) {
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? "",
    status: task.status,
    priority: task.priority,
    frequency: task.frequency,
    dueDate: task.dueDate?.toISOString().slice(0, 10) ?? "",
    completedAt: task.completedAt?.toISOString() ?? null,
    createdAt: task.createdAt.toISOString(),
  };
}
