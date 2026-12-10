import { prisma } from "@/lib/prisma";
import { validateGoalInput } from "@/lib/project-goals";
import {
  goalSelection,
  toGoalResponse,
  verifyGoalLinks,
} from "@/lib/project-goals-api";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";

async function handleGET() {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to view goals." }, { status: 401 });
  }

  const goals = await prisma.goal.findMany({
    where: { userId },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    select: goalSelection,
  });

  return Response.json({ goals: goals.map(toGoalResponse) });
}

async function handlePOST(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to create a goal." }, { status: 401 });
  }

  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }

  const validation = validateGoalInput(body.data);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  const result = await prisma.$transaction(async (transaction) => {
    const ownership = await verifyGoalLinks(
      transaction,
      userId,
      validation.projectIds,
      validation.taskIds,
    );
    if (ownership.error) {
      return { error: ownership.error };
    }

    const created = await transaction.goal.create({
      data: {
        ...validation.data,
        userId,
      },
      select: { id: true },
    });

    if (validation.projectIds && validation.projectIds.length > 0) {
      await transaction.project.updateMany({
        where: { id: { in: validation.projectIds }, userId },
        data: { goalId: created.id },
      });
    }

    if (validation.taskIds && validation.taskIds.length > 0) {
      await transaction.task.updateMany({
        where: { id: { in: validation.taskIds }, userId, deletedAt: null },
        data: { goalId: created.id },
      });
    }

    const fullGoal = await transaction.goal.findUnique({
      where: { id: created.id },
      select: goalSelection,
    });

    return { goal: fullGoal };
  });

  if (result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  return Response.json({ goal: toGoalResponse(result.goal) }, { status: 201 });
}

export const GET = withJsonErrorHandling(handleGET);
export const POST = withJsonErrorHandling(handlePOST);
