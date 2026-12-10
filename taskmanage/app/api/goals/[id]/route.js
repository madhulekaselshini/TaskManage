import { prisma } from "@/lib/prisma";
import { validateGoalInput } from "@/lib/project-goals";
import {
  goalSelection,
  toGoalResponse,
  verifyGoalLinks,
} from "@/lib/project-goals-api";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";
import { refreshProgression } from "@/lib/progression";
import { getUserTimeZone } from "@/lib/user-time-zone";

async function handleGET(_request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to view this goal." }, { status: 401 });
  }

  const { id } = await params;
  const goal = await prisma.goal.findFirst({
    where: { id, userId },
    select: goalSelection,
  });

  if (!goal) {
    return Response.json({ error: "Goal not found." }, { status: 404 });
  }

  return Response.json({ goal: toGoalResponse(goal) });
}

async function handlePATCH(request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to update this goal." }, { status: 401 });
  }

  const { id } = await params;
  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }

  const validation = validateGoalInput(body.data, { partial: true });
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  const timeZone = await getUserTimeZone(userId);
  const result = await prisma.$transaction(async (transaction) => {
    const existing = await transaction.goal.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      return { notFound: true };
    }

    const ownership = await verifyGoalLinks(
      transaction,
      userId,
      validation.projectIds,
      validation.taskIds,
    );
    if (ownership.error) {
      return { error: ownership.error };
    }

    if (Object.keys(validation.data).length > 0) {
      await transaction.goal.update({
        where: { id },
        data: validation.data,
      });
    }

    if (validation.projectIds !== undefined) {
      await transaction.project.updateMany({
        where: { userId, goalId: id, id: { notIn: validation.projectIds } },
        data: { goalId: null },
      });
      if (validation.projectIds.length > 0) {
        await transaction.project.updateMany({
          where: { userId, id: { in: validation.projectIds } },
          data: { goalId: id },
        });
      }
    }

    if (validation.taskIds !== undefined) {
      await transaction.task.updateMany({
        where: { userId, goalId: id, deletedAt: null, id: { notIn: validation.taskIds } },
        data: { goalId: null },
      });
      if (validation.taskIds.length > 0) {
        await transaction.task.updateMany({
          where: { userId, deletedAt: null, id: { in: validation.taskIds } },
          data: { goalId: id },
        });
      }
    }

    const updated = await transaction.goal.findUnique({
      where: { id },
      select: goalSelection,
    });
    const progression = validation.data.status === "ACHIEVED"
      ? await refreshProgression(transaction, userId, timeZone)
      : null;
    return { goal: updated, progression };
  });

  if (result.notFound) {
    return Response.json({ error: "Goal not found." }, { status: 404 });
  }
  if (result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  return Response.json({ goal: toGoalResponse(result.goal), ...(result.progression ? { progression: result.progression } : {}) });
}

async function handleDELETE(_request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to delete this goal." }, { status: 401 });
  }

  const { id } = await params;
  const result = await prisma.goal.deleteMany({
    where: { id, userId },
  });

  if (result.count === 0) {
    return Response.json({ error: "Goal not found." }, { status: 404 });
  }

  return new Response(null, { status: 204 });
}

export const GET = withJsonErrorHandling(handleGET);
export const PATCH = withJsonErrorHandling(handlePATCH);
export const DELETE = withJsonErrorHandling(handleDELETE);
