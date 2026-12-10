import {
  calculateGoalProgress,
  calculateProjectProgress,
} from "./project-goals.js";

export const projectSelection = {
  id: true,
  title: true,
  description: true,
  kind: true,
  startDate: true,
  endDate: true,
  targetCompletionPct: true,
  color: true,
  icon: true,
  archived: true,
  goalId: true,
  createdAt: true,
  updatedAt: true,
  goal: {
    select: {
      id: true,
      title: true,
      color: true,
      status: true,
    },
  },
  tasks: {
    where: { deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      status: true,
      priority: true,
      difficulty: true,
      dueDate: true,
      archived: true,
      deletedAt: true,
    },
  },
  focusSessions: {
    where: { status: "FINISHED", isCompleted: true },
    select: { elapsedSeconds: true },
  },
};

export function toProjectResponse(project) {
  const tasks = (project.tasks ?? []).map((task) => ({
    ...task,
    dueDate: task.dueDate?.toISOString().slice(0, 10) ?? "",
  }));
  const completedFocusSeconds = (project.focusSessions ?? []).reduce(
    (sum, session) => sum + (session.elapsedSeconds || 0),
    0,
  );

  return {
    id: project.id,
    title: project.title,
    description: project.description ?? "",
    kind: project.kind,
    startDate: project.startDate?.toISOString().slice(0, 10) ?? "",
    endDate: project.endDate?.toISOString().slice(0, 10) ?? "",
    targetCompletionPct: project.targetCompletionPct,
    color: project.color,
    icon: project.icon,
    archived: project.archived,
    goalId: project.goalId ?? null,
    goal: project.goal ?? null,
    tasks,
    completedFocusSeconds,
    progress: calculateProjectProgress(project, project.tasks ?? []),
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

export const goalSelection = {
  id: true,
  title: true,
  outcomeDescription: true,
  targetDate: true,
  status: true,
  color: true,
  createdAt: true,
  updatedAt: true,
  projects: {
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      kind: true,
      color: true,
      icon: true,
      targetCompletionPct: true,
      archived: true,
      tasks: {
        where: { deletedAt: null },
        select: {
          id: true,
          title: true,
          status: true,
          difficulty: true,
          projectId: true,
          goalId: true,
          deletedAt: true,
        },
      },
    },
  },
  tasks: {
    where: { deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      status: true,
      difficulty: true,
      projectId: true,
      goalId: true,
      dueDate: true,
      deletedAt: true,
    },
  },
};

export function toGoalResponse(goal) {
  const projects = (goal.projects ?? []).map((project) => ({
    id: project.id,
    title: project.title,
    kind: project.kind,
    color: project.color,
    icon: project.icon,
    archived: project.archived,
    progress: calculateProjectProgress(project, project.tasks ?? []),
  }));

  const directTasks = (goal.tasks ?? []).map((task) => ({
    id: task.id,
    title: task.title,
    status: task.status,
    difficulty: task.difficulty,
    projectId: task.projectId,
    dueDate: task.dueDate?.toISOString().slice(0, 10) ?? "",
  }));

  return {
    id: goal.id,
    title: goal.title,
    outcomeDescription: goal.outcomeDescription ?? "",
    targetDate: goal.targetDate?.toISOString().slice(0, 10) ?? "",
    status: goal.status,
    color: goal.color,
    projects,
    tasks: directTasks,
    progress: calculateGoalProgress(goal, goal.projects ?? [], goal.tasks ?? []),
    createdAt: goal.createdAt.toISOString(),
    updatedAt: goal.updatedAt.toISOString(),
  };
}

export async function verifyGoalLinks(transaction, userId, projectIds, taskIds) {
  if (projectIds && projectIds.length > 0) {
    const ownedProjects = await transaction.project.findMany({
      where: { id: { in: projectIds }, userId },
      select: { id: true },
    });
    if (ownedProjects.length !== projectIds.length) {
      return { error: "One or more selected projects were not found." };
    }
  }

  if (taskIds && taskIds.length > 0) {
    const ownedTasks = await transaction.task.findMany({
      where: { id: { in: taskIds }, userId, deletedAt: null },
      select: { id: true },
    });
    if (ownedTasks.length !== taskIds.length) {
      return { error: "One or more selected tasks were not found." };
    }
  }

  return { error: null };
}
