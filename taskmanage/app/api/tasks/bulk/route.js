import { prisma } from "@/lib/prisma";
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
import { awardTaskCompletions, evaluateProjectCompletion } from "@/lib/progression";

const allowedBulkActions = new Set([
  "complete",
  "move",
  "archive",
  "unarchive",
  "delete",
]);

async function handlePOST(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to update tasks." }, { status: 401 });
  }

  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }

  const input = body.data;
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return Response.json({ error: "Bulk request must be an object." }, { status: 400 });
  }

  const { action, taskIds } = input;
  if (!allowedBulkActions.has(action)) {
    return Response.json({ error: "Choose a valid bulk action." }, { status: 400 });
  }

  if (!Array.isArray(taskIds) || taskIds.length === 0 || taskIds.length > 200) {
    return Response.json(
      { error: "Select between 1 and 200 tasks." },
      { status: 400 },
    );
  }

  const uniqueIds = [];
  const seen = new Set();
  for (const id of taskIds) {
    if (typeof id !== "string" || !id.trim() || id.length > 64) {
      return Response.json({ error: "Invalid task ID in selection." }, { status: 400 });
    }
    const clean = id.trim();
    if (!seen.has(clean)) {
      seen.add(clean);
      uniqueIds.push(clean);
    }
  }

  let moveData = null;
  if (action === "move") {
    const hasProject = Object.hasOwn(input, "projectId");
    const hasGoal = Object.hasOwn(input, "goalId");
    if (!hasProject && !hasGoal) {
      return Response.json(
        { error: "Choose a destination project or goal." },
        { status: 400 },
      );
    }

    const projectId =
      input.projectId === null || input.projectId === ""
        ? null
        : typeof input.projectId === "string"
          ? input.projectId.trim()
          : undefined;
    const goalId =
      input.goalId === null || input.goalId === ""
        ? null
        : typeof input.goalId === "string"
          ? input.goalId.trim()
          : undefined;

    if ((hasProject && projectId === undefined) || (hasGoal && goalId === undefined)) {
      return Response.json({ error: "Choose a valid destination." }, { status: 400 });
    }

    const ownership = await verifyTaskLinkOwnership(prisma, userId, {
      projectId: hasProject ? projectId : null,
      goalId: hasGoal ? goalId : null,
    });
    if (ownership.error) {
      return Response.json({ error: ownership.error }, { status: 400 });
    }

    moveData = {
      ...(hasProject ? { projectId } : {}),
      ...(hasGoal ? { goalId } : {}),
    };
  }

  const timeZone = ["complete", "delete"].includes(action)
    ? await getUserTimeZone(userId)
    : "UTC";

  const outcome = await prisma.$transaction(async (transaction) => {
    const matchingTasks = await transaction.task.findMany({
      where: {
        id: { in: uniqueIds },
        userId,
        deletedAt: null,
      },
      select: taskSelection,
    });

    if (matchingTasks.length === 0) {
      return { tasks: [], nextTasks: [], removedIds: [] };
    }

    if (action === "delete") {
      const deletedAt = new Date();
      await transaction.task.updateMany({
        where: {
          id: { in: matchingTasks.map((t) => t.id) },
          userId,
          deletedAt: null,
        },
        data: { deletedAt },
      });

      await transaction.taskActivity.createMany({
        data: matchingTasks.map((t) => ({
          action: "TASK_DELETED",
          taskTitle: t.title,
          taskId: t.id,
          userId,
        })),
      });

      const progression = await evaluateProjectCompletion(transaction, {
        userId,
        projectIds: matchingTasks.map((task) => task.projectId),
        timeZone,
      });

      return {
        tasks: [],
        nextTasks: [],
        removedIds: matchingTasks.map((t) => t.id),
        progression,
      };
    }

    if (action === "archive" || action === "unarchive") {
      const archived = action === "archive";
      const targets = matchingTasks.filter((t) => t.archived !== archived);
      if (targets.length > 0) {
        await transaction.task.updateMany({
          where: {
            id: { in: targets.map((t) => t.id) },
            userId,
            deletedAt: null,
          },
          data: { archived },
        });
        await transaction.taskActivity.createMany({
          data: targets.map((t) => ({
            action: archived ? "TASK_ARCHIVED" : "TASK_UNARCHIVED",
            taskTitle: t.title,
            taskId: t.id,
            userId,
          })),
        });
      }

      const refreshed = await transaction.task.findMany({
        where: { id: { in: matchingTasks.map((t) => t.id) }, userId, deletedAt: null },
        select: taskSelection,
      });
      return { tasks: refreshed, nextTasks: [], removedIds: [] };
    }

    if (action === "move") {
      await transaction.task.updateMany({
        where: {
          id: { in: matchingTasks.map((t) => t.id) },
          userId,
          deletedAt: null,
        },
        data: moveData,
      });
      await transaction.taskActivity.createMany({
        data: matchingTasks.map((t) => ({
          action: "TASK_UPDATED",
          taskTitle: t.title,
          taskId: t.id,
          userId,
        })),
      });
      const refreshed = await transaction.task.findMany({
        where: { id: { in: matchingTasks.map((t) => t.id) }, userId, deletedAt: null },
        select: taskSelection,
      });
      return { tasks: refreshed, nextTasks: [], removedIds: [] };
    }

    // action === "complete"
    const toComplete = matchingTasks.filter((t) => t.status !== "COMPLETED");
    const completedAt = new Date();
    const nextTasks = [];
    let progression = null;

    if (toComplete.length > 0) {
      await transaction.task.updateMany({
        where: {
          id: { in: toComplete.map((t) => t.id) },
          userId,
          deletedAt: null,
          status: { not: "COMPLETED" },
        },
        data: { status: "COMPLETED", completedAt },
      });

      await transaction.taskActivity.createMany({
        data: toComplete.map((t) => ({
          action: "TASK_COMPLETED",
          taskTitle: t.title,
          taskId: t.id,
          userId,
        })),
      });
      progression = await awardTaskCompletions(transaction, {
        userId,
        tasks: toComplete,
        timeZone,
        completedAt,
      });
      for (const item of toComplete) {
        if (item.frequency !== "NONE" && !item.archived) {
          const nextTask = await transaction.task.create({
            data: {
              title: item.title,
              description: item.description,
              status: "PENDING",
              priority: item.priority,
              frequency: item.frequency,
              recurrenceWeekdays: item.recurrenceWeekdays,
              difficulty: item.difficulty,
              targetValue: item.targetValue,
              unit: item.unit,
              projectId: item.projectId,
              goalId: item.goalId,
              dueDate: getNextTaskDueDate(
                item.frequency,
                item.dueDate,
                completedAt,
                timeZone,
                item.recurrenceWeekdays,
              ),
              recurrenceParentId: item.id,
              userId,
            },
            select: taskSelection,
          });
          nextTasks.push(nextTask);
        }
      }

      if (nextTasks.length > 0) {
        await transaction.taskActivity.createMany({
          data: nextTasks.map((t) => ({
            action: "NEXT_OCCURRENCE_CREATED",
            taskTitle: t.title,
            taskId: t.id,
            userId,
          })),
        });
      }
      const projectProgression = await evaluateProjectCompletion(transaction, {
        userId,
        projectIds: toComplete.map((task) => task.projectId),
        timeZone,
      });
      if (projectProgression) {
        progression = {
          ...projectProgression,
          xpDelta: progression.xpDelta + projectProgression.xpDelta,
          levelBefore: progression.levelBefore,
          levelUp: projectProgression.level > progression.levelBefore,
          newAchievements: [...(progression.newAchievements || []), ...(projectProgression.newAchievements || [])],
        };
      }
    }

    const refreshed = await transaction.task.findMany({
      where: { id: { in: matchingTasks.map((t) => t.id) }, userId, deletedAt: null },
      select: taskSelection,
    });
    return { tasks: refreshed, nextTasks, removedIds: [], progression };
  });

  return Response.json({
    tasks: outcome.tasks.map(toTaskResponse),
    nextTasks: outcome.nextTasks.map(toTaskResponse),
    removedIds: outcome.removedIds,
    ...(outcome.progression ? { progression: outcome.progression } : {}),
  });
}

export const POST = withJsonErrorHandling(handlePOST);
