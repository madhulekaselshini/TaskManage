export const focusSessionSelection = {
  id: true,
  userId: true,
  startedAt: true,
  endedAt: true,
  manualDate: true,
  plannedDurationMinutes: true,
  elapsedSeconds: true,
  activeSegmentStartedAt: true,
  expectedCompletionAt: true,
  status: true,
  notificationStatus: true,
  notificationAttempts: true,
  source: true,
  isCompleted: true,
  taskId: true,
  projectId: true,
  task: {
    select: {
      id: true,
      title: true,
    },
  },
  project: {
    select: {
      id: true,
      title: true,
      color: true,
      icon: true,
    },
  },
};

export function toFocusSessionResponse(session) {
  return {
    id: session.id,
    startedAt: session.startedAt.toISOString(),
    endedAt: session.endedAt?.toISOString() ?? null,
    manualDate: session.manualDate?.toISOString().slice(0, 10) ?? null,
    plannedDurationMinutes: session.plannedDurationMinutes,
    elapsedSeconds: session.elapsedSeconds,
    activeSegmentStartedAt:
      session.activeSegmentStartedAt?.toISOString() ?? null,
    expectedCompletionAt:
      session.expectedCompletionAt?.toISOString() ?? null,
    status: session.status,
    source: session.source,
    isCompleted: session.isCompleted,
    taskId: session.taskId ?? null,
    projectId: session.projectId ?? null,
    task: session.task ?? null,
    project: session.project ?? null,
  };
}

export async function verifyFocusLinkOwnership(
  prismaClient,
  userId,
  { taskId, projectId },
) {
  if (taskId) {
    const task = await prismaClient.task.findFirst({
      where: { id: taskId, userId, deletedAt: null },
      select: { id: true },
    });
    if (!task) {
      return { error: "Selected task was not found." };
    }
  }

  if (projectId) {
    const project = await prismaClient.project.findFirst({
      where: { id: projectId, userId },
      select: { id: true },
    });
    if (!project) {
      return { error: "Selected project was not found." };
    }
  }

  return { error: null };
}
