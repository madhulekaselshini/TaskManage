export async function loadWorkspaceData(database, userId) {
  const [
    profile,
    tasks,
    completionLogs,
    projects,
    goals,
    focusSessions,
    taskActivities,
    achievements,
    savedViews,
  ] = await Promise.all([
    database.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        timeZone: true,
        preferredFocusDurationMinutes: true,
        avatarColor: true,
        onboardingCompleted: true,
      },
    }),
    database.task.findMany({
      where: { userId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        priority: true,
        frequency: true,
        recurrenceWeekdays: true,
        recurrenceParentId: true,
        dueDate: true,
        reminderSentFor: true,
        emailReminderSentFor: true,
        archived: true,
        difficulty: true,
        targetValue: true,
        unit: true,
        note: true,
        mood: true,
        projectId: true,
        goalId: true,
        completedAt: true,
        deletedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    database.taskCompletionLog.findMany({
      where: { userId },
      orderBy: [{ completedAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        taskId: true,
        taskTitle: true,
        completedAt: true,
        completionDate: true,
        baseXp: true,
        streakMultiplier: true,
        xpAwarded: true,
        reversedAt: true,
      },
    }),
    database.project.findMany({
      where: { userId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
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
        completionXpAwarded: true,
        completionXp: true,
        goalId: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    database.goal.findMany({
      where: { userId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        title: true,
        outcomeDescription: true,
        targetDate: true,
        status: true,
        color: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    database.focusSession.findMany({
      where: { userId },
      orderBy: [{ startedAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        startedAt: true,
        endedAt: true,
        plannedDurationMinutes: true,
        elapsedSeconds: true,
        status: true,
        source: true,
        manualDate: true,
        isCompleted: true,
        xpAwarded: true,
        taskId: true,
        projectId: true,
        createdAt: true,
      },
    }),
    database.taskActivity.findMany({
      where: { userId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        action: true,
        taskTitle: true,
        taskId: true,
        createdAt: true,
      },
    }),
    database.userAchievement.findMany({
      where: { userId },
      orderBy: [{ unlockedAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        achievementKey: true,
        unlockedAt: true,
        rewardXp: true,
      },
    }),
    database.savedFilterView.findMany({
      where: { userId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, name: true, filters: true, createdAt: true, updatedAt: true },
    }),
  ]);

  return {
    profile,
    tasks,
    completionLogs,
    projects,
    goals,
    focusSessions,
    taskActivities,
    achievements,
    savedViews,
  };
}

function serializedDate(value, dateOnly = false) {
  if (!value) {
    return null;
  }
  const iso = value.toISOString();
  return dateOnly ? iso.slice(0, 10) : iso;
}

export function serializeWorkspaceData(workspace) {
  return {
    profile: workspace.profile,
    tasks: workspace.tasks.map((task) => ({
      ...task,
      dueDate: serializedDate(task.dueDate, true),
      reminderSentFor: serializedDate(task.reminderSentFor, true),
      emailReminderSentFor: serializedDate(task.emailReminderSentFor, true),
      completedAt: serializedDate(task.completedAt),
      deletedAt: serializedDate(task.deletedAt),
      createdAt: serializedDate(task.createdAt),
      updatedAt: serializedDate(task.updatedAt),
    })),
    completionLogs: workspace.completionLogs.map((log) => ({
      ...log,
      completedAt: serializedDate(log.completedAt),
      completionDate: serializedDate(log.completionDate, true),
      reversedAt: serializedDate(log.reversedAt),
    })),
    projects: workspace.projects.map((project) => ({
      ...project,
      startDate: serializedDate(project.startDate, true),
      endDate: serializedDate(project.endDate, true),
      createdAt: serializedDate(project.createdAt),
      updatedAt: serializedDate(project.updatedAt),
    })),
    goals: workspace.goals.map((goal) => ({
      ...goal,
      targetDate: serializedDate(goal.targetDate, true),
      createdAt: serializedDate(goal.createdAt),
      updatedAt: serializedDate(goal.updatedAt),
    })),
    focusSessions: workspace.focusSessions.map((session) => ({
      ...session,
      startedAt: serializedDate(session.startedAt),
      endedAt: serializedDate(session.endedAt),
      manualDate: serializedDate(session.manualDate, true),
      createdAt: serializedDate(session.createdAt),
    })),
    taskActivities: workspace.taskActivities.map((activity) => ({
      ...activity,
      createdAt: serializedDate(activity.createdAt),
    })),
    achievements: workspace.achievements.map((achievement) => ({
      ...achievement,
      unlockedAt: serializedDate(achievement.unlockedAt),
    })),
    savedViews: workspace.savedViews.map((view) => ({
      ...view,
      createdAt: serializedDate(view.createdAt),
      updatedAt: serializedDate(view.updatedAt),
    })),
  };
}
