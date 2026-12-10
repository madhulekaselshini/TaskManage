import { prisma } from "@/lib/prisma";
import { validateProjectInput } from "@/lib/project-goals";
import { projectSelection, toProjectResponse } from "@/lib/project-goals-api";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";
import { evaluateProjectCompletion, refreshProgression } from "@/lib/progression";
import { getUserTimeZone } from "@/lib/user-time-zone";

async function handleGET(_request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to view this project." }, { status: 401 });
  }

  const { id } = await params;
  const project = await prisma.project.findFirst({
    where: { id, userId },
    select: projectSelection,
  });

  if (!project) {
    return Response.json({ error: "Project not found." }, { status: 404 });
  }

  return Response.json({ project: toProjectResponse(project) });
}

async function handlePATCH(request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to update this project." }, { status: 401 });
  }

  const { id } = await params;
  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }

  const validation = validateProjectInput(body.data, { partial: true });
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  const existing = await prisma.project.findFirst({
    where: { id, userId },
    select: { id: true, startDate: true, endDate: true },
  });
  if (!existing) {
    return Response.json({ error: "Project not found." }, { status: 404 });
  }

  const effectiveStart = Object.hasOwn(validation.data, "startDate")
    ? validation.data.startDate
    : existing.startDate;
  const effectiveEnd = Object.hasOwn(validation.data, "endDate")
    ? validation.data.endDate
    : existing.endDate;
  if (
    effectiveStart &&
    effectiveEnd &&
    effectiveEnd.getTime() < effectiveStart.getTime()
  ) {
    return Response.json(
      { error: "End date must be on or after the start date." },
      { status: 400 },
    );
  }

  if (validation.data.goalId) {
    const goal = await prisma.goal.findFirst({
      where: { id: validation.data.goalId, userId },
      select: { id: true },
    });
    if (!goal) {
      return Response.json({ error: "Selected goal was not found." }, { status: 400 });
    }
  }

  const timeZone = await getUserTimeZone(userId);
  const result = await prisma.$transaction(async (transaction) => {
    const updated = await transaction.project.update({
      where: { id },
      data: validation.data,
      select: projectSelection,
    });
    const progression = await evaluateProjectCompletion(transaction, { userId, projectIds: [id], timeZone });
    return { updated, progression };
  });

  return Response.json({ project: toProjectResponse(result.updated), ...(result.progression ? { progression: result.progression } : {}) });
}

async function handleDELETE(_request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to delete this project." }, { status: 401 });
  }

  const { id } = await params;
  const timeZone = await getUserTimeZone(userId);
  const result = await prisma.$transaction(async (transaction) => {
    const deleted = await transaction.project.deleteMany({ where: { id, userId } });
    if (deleted.count) await refreshProgression(transaction, userId, timeZone);
    return deleted;
  });

  if (result.count === 0) {
    return Response.json({ error: "Project not found." }, { status: 404 });
  }

  return new Response(null, { status: 204 });
}

export const GET = withJsonErrorHandling(handleGET);
export const PATCH = withJsonErrorHandling(handlePATCH);
export const DELETE = withJsonErrorHandling(handleDELETE);
