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

export const taskSelection = {
  id: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  frequency: true,
  recurrenceParentId: true,
  recurrenceWeekdays: true,
  dueDate: true,
  archived: true,
  difficulty: true,
  targetValue: true,
  unit: true,
  note: true,
  mood: true,
  projectId: true,
  goalId: true,
  completedAt: true,
  createdAt: true,
  project: {
    select: {
      id: true,
      title: true,
      color: true,
      icon: true,
      kind: true,
    },
  },
  goal: {
    select: {
      id: true,
      title: true,
      color: true,
      status: true,
    },
  },
};

export function toTaskResponse(task) {
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? "",
    status: task.status,
    priority: task.priority,
    frequency: task.frequency,
    recurrenceParentId: task.recurrenceParentId ?? null,
    recurrenceWeekdays: Array.isArray(task.recurrenceWeekdays)
      ? task.recurrenceWeekdays
      : [],
    dueDate: task.dueDate?.toISOString().slice(0, 10) ?? "",
    archived: Boolean(task.archived),
    difficulty: task.difficulty ?? null,
    targetValue: task.targetValue ?? null,
    unit: task.unit ?? "",
    note: task.note ?? "",
    mood: task.mood ?? null,
    projectId: task.projectId ?? null,
    goalId: task.goalId ?? null,
    project: task.project ?? null,
    goal: task.goal ?? null,
    completedAt: task.completedAt?.toISOString() ?? null,
    createdAt: task.createdAt.toISOString(),
  };
}

export async function verifyTaskLinkOwnership(
  prismaClient,
  userId,
  { projectId, goalId },
) {
  if (projectId) {
    const project = await prismaClient.project.findFirst({
      where: { id: projectId, userId },
      select: { id: true },
    });
    if (!project) {
      return { error: "Selected project was not found." };
    }
  }

  if (goalId) {
    const goal = await prismaClient.goal.findFirst({
      where: { id: goalId, userId },
      select: { id: true },
    });
    if (!goal) {
      return { error: "Selected goal was not found." };
    }
  }

  return { error: null };
}
