import { randomUUID } from "node:crypto";
import { refreshProgression } from "./progression.js";
import { validateWorkspaceBackup } from "./workspace-backup.js";

function toDateTime(value) {
  return value === null ? null : new Date(value);
}

function toDateOnly(value) {
  return value === null ? null : new Date(`${value}T00:00:00.000Z`);
}

async function prepareIdPlan(model, records, userId) {
  const existing = records.length
    ? await model.findMany({
        where: { id: { in: records.map((record) => record.id) } },
        select: { id: true, userId: true },
      })
    : [];
  const existingById = new Map(existing.map((record) => [record.id, record]));
  const idMap = new Map();
  const recordsToInsert = [];

  for (const record of records) {
    const collision = existingById.get(record.id);
    if (collision?.userId === userId) {
      idMap.set(record.id, record.id);
      continue;
    }

    const id = collision ? randomUUID() : record.id;
    idMap.set(record.id, id);
    recordsToInsert.push({ ...record, id });
  }

  return { idMap, recordsToInsert };
}

function mapNullableId(idMap, value) {
  return value === null ? null : (idMap.get(value) ?? null);
}

function createMany(databaseModel, rows, options = {}) {
  return rows.length
    ? databaseModel.createMany({ data: rows, ...options })
    : Promise.resolve({ count: 0 });
}

export async function restoreWorkspace(database, userId, input) {
  const validation = validateWorkspaceBackup(input);
  if (validation.error) {
    return { error: validation.error };
  }

  const { backup } = validation;
  const data = backup.data;
  const counts = await database.$transaction(
    async (transaction) => {
      const [
        goalsPlan,
        projectsPlan,
        tasksPlan,
        logsPlan,
        focusPlan,
        activitiesPlan,
        achievementsPlan,
        savedViewsPlan,
      ] = await Promise.all([
        prepareIdPlan(transaction.goal, data.goals, userId),
        prepareIdPlan(transaction.project, data.projects, userId),
        prepareIdPlan(transaction.task, data.tasks, userId),
        prepareIdPlan(transaction.taskCompletionLog, data.completionLogs, userId),
        prepareIdPlan(transaction.focusSession, data.focusSessions, userId),
        prepareIdPlan(transaction.taskActivity, data.taskActivities, userId),
        prepareIdPlan(transaction.userAchievement, data.achievements, userId),
        prepareIdPlan(transaction.savedFilterView, data.savedViews, userId),
      ]);

      const goals = goalsPlan.recordsToInsert.map((goal) => ({
        id: goal.id,
        title: goal.title,
        outcomeDescription: goal.outcomeDescription,
        targetDate: toDateOnly(goal.targetDate),
        status: goal.status,
        color: goal.color,
        createdAt: new Date(goal.createdAt),
        updatedAt: new Date(goal.updatedAt),
        userId,
      }));
      const goalResult = await createMany(transaction.goal, goals);

      const projects = projectsPlan.recordsToInsert.map((project) => ({
        id: project.id,
        title: project.title,
        description: project.description,
        kind: project.kind,
        startDate: toDateOnly(project.startDate),
        endDate: toDateOnly(project.endDate),
        targetCompletionPct: project.targetCompletionPct,
        color: project.color,
        icon: project.icon,
        archived: project.archived,
        completionXpAwarded: project.completionXpAwarded,
        completionXp: project.completionXp,
        goalId: mapNullableId(goalsPlan.idMap, project.goalId),
        createdAt: new Date(project.createdAt),
        updatedAt: new Date(project.updatedAt),
        userId,
      }));
      const projectResult = await createMany(transaction.project, projects);

      const tasks = tasksPlan.recordsToInsert.map((task) => ({
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        frequency: task.frequency,
        recurrenceWeekdays: task.recurrenceWeekdays,
        recurrenceParentId: mapNullableId(tasksPlan.idMap, task.recurrenceParentId),
        dueDate: toDateOnly(task.dueDate),
        reminderSentFor: toDateOnly(task.reminderSentFor),
        emailReminderSentFor: toDateOnly(task.emailReminderSentFor),
        archived: task.archived,
        difficulty: task.difficulty,
        targetValue: task.targetValue,
        unit: task.unit,
        note: task.note,
        mood: task.mood,
        projectId: mapNullableId(projectsPlan.idMap, task.projectId),
        goalId: mapNullableId(goalsPlan.idMap, task.goalId),
        completedAt: toDateTime(task.completedAt),
        deletedAt: toDateTime(task.deletedAt),
        createdAt: new Date(task.createdAt),
        updatedAt: new Date(task.updatedAt),
        userId,
      }));
      const rootTasks = tasks.filter((task) => !task.recurrenceParentId);
      const occurrenceTasks = tasks.filter((task) => task.recurrenceParentId);
      await createMany(transaction.task, rootTasks);
      const taskResult = await createMany(transaction.task, occurrenceTasks);

      const completionLogs = logsPlan.recordsToInsert.map((log) => ({
        id: log.id,
        taskId: tasksPlan.idMap.get(log.taskId) ?? log.taskId,
        taskTitle: log.taskTitle,
        completedAt: new Date(log.completedAt),
        completionDate: toDateOnly(log.completionDate),
        baseXp: log.baseXp,
        streakMultiplier: log.streakMultiplier,
        xpAwarded: log.xpAwarded,
        reversedAt: toDateTime(log.reversedAt),
        userId,
      }));
      const logResult = await createMany(transaction.taskCompletionLog, completionLogs);

      const focusSessions = focusPlan.recordsToInsert.map((session) => {
        const startedAt = new Date(session.startedAt);
        const isActive = session.status !== "FINISHED";
        return {
          id: session.id,
          startedAt,
          endedAt: isActive
            ? new Date(session.endedAt ?? session.startedAt)
            : toDateTime(session.endedAt) ?? startedAt,
          plannedDurationMinutes: session.plannedDurationMinutes,
          elapsedSeconds: session.elapsedSeconds,
          status: isActive ? "FINISHED" : session.status,
          source: session.source,
          manualDate: toDateOnly(session.manualDate),
          isCompleted: isActive ? false : session.isCompleted,
          xpAwarded: session.xpAwarded,
          taskId: mapNullableId(tasksPlan.idMap, session.taskId),
          projectId: mapNullableId(projectsPlan.idMap, session.projectId),
          createdAt: new Date(session.createdAt),
          userId,
        };
      });
      const focusResult = await createMany(transaction.focusSession, focusSessions);

      const taskActivities = activitiesPlan.recordsToInsert.map((activity) => ({
        id: activity.id,
        action: activity.action,
        taskTitle: activity.taskTitle,
        taskId: activity.taskId
          ? (tasksPlan.idMap.get(activity.taskId) ?? activity.taskId)
          : null,
        createdAt: new Date(activity.createdAt),
        userId,
      }));
      const activityResult = await createMany(transaction.taskActivity, taskActivities);

      const achievements = achievementsPlan.recordsToInsert.map((achievement) => ({
        id: achievement.id,
        achievementKey: achievement.achievementKey,
        unlockedAt: new Date(achievement.unlockedAt),
        rewardXp: achievement.rewardXp,
        userId,
      }));
      const achievementResult = await createMany(
        transaction.userAchievement,
        achievements,
        { skipDuplicates: true },
      );

      const savedViews = savedViewsPlan.recordsToInsert.map((view) => ({
        id: view.id,
        name: view.name,
        filters: view.filters,
        createdAt: new Date(view.createdAt),
        updatedAt: new Date(view.updatedAt),
        userId,
      }));
      const savedViewResult = await createMany(transaction.savedFilterView, savedViews);

      await transaction.user.update({
        where: { id: userId },
        data: {
          name: backup.profile.name,
          timeZone: backup.profile.timeZone,
          timeZoneInitialized: true,
          preferredFocusDurationMinutes:
            backup.profile.preferredFocusDurationMinutes,
          avatarColor: backup.profile.avatarColor,
          onboardingCompleted: backup.profile.onboardingCompleted,
        },
      });
      await refreshProgression(
        transaction,
        userId,
        backup.profile.timeZone,
      );

      return {
        goals: goalResult.count,
        projects: projectResult.count,
        tasks: rootTasks.length + taskResult.count,
        completionLogs: logResult.count,
        focusSessions: focusResult.count,
        taskActivities: activityResult.count,
        achievements: achievementResult.count,
        savedViews: savedViewResult.count,
      };
    },
    { maxWait: 10_000, timeout: 30_000 },
  );

  return { counts };
}
