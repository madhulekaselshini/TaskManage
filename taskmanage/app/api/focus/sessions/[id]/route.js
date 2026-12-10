import { prisma } from "@/lib/prisma";
import { validateFocusSessionPatch } from "@/lib/focus-tracker";
import {
  focusSessionSelection,
  toFocusSessionResponse,
  verifyFocusLinkOwnership,
} from "@/lib/focus-api";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { withJsonErrorHandling } from "@/lib/api-route";
import { refreshProgression } from "@/lib/progression";

async function handlePATCH(request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json(
      { error: "Sign in to update focus sessions." },
      { status: 401 },
    );
  }

  const { id } = await params;
  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }

  const existing = await prisma.focusSession.findFirst({
    where: { id, userId },
    select: {
      id: true,
      status: true,
      source: true,
      plannedDurationMinutes: true,
      isCompleted: true,
      elapsedSeconds: true,
      xpAwarded: true,
    },
  });
  if (!existing) {
    return Response.json({ error: "Focus session not found." }, { status: 404 });
  }

  const timeZone = await getUserTimeZone(userId);
  const validation = validateFocusSessionPatch(
    body.data,
    existing,
    timeZone,
    new Date(),
  );
  if (validation.error) {
    const statusCode =
      existing.status !== "FINISHED" &&
      (Object.hasOwn(body.data, "isCompleted") ||
        Object.hasOwn(body.data, "durationMinutes"))
        ? 409
        : 400;
    return Response.json({ error: validation.error }, { status: statusCode });
  }

  const ownership = await verifyFocusLinkOwnership(prisma, userId, {
    taskId: validation.data.taskId ?? null,
    projectId: validation.data.projectId ?? null,
  });
  if (ownership.error) {
    return Response.json({ error: ownership.error }, { status: 400 });
  }

  const completionChanged = Object.hasOwn(validation.data, "isCompleted") && validation.data.isCompleted !== existing.isCompleted;
  const elapsedSeconds = validation.data.elapsedSeconds ?? existing.elapsedSeconds;
  const xpAwarded = validation.data.isCompleted === true
    ? Math.max(existing.xpAwarded, Math.max(1, Math.floor(elapsedSeconds / 60)))
    : validation.data.isCompleted === false
      ? 0
      : existing.xpAwarded;
  const result = await prisma.$transaction(async (transaction) => {
    const changed = await transaction.focusSession.updateMany({
      where: { id, userId, status: "FINISHED", isCompleted: existing.isCompleted },
      data: { ...validation.data, xpAwarded },
    });
    if (!changed.count) return null;
    const updated = await transaction.focusSession.findFirst({ where: { id, userId }, select: focusSessionSelection });
    const progression = completionChanged ? await refreshProgression(transaction, userId, timeZone) : null;
    return { updated, progression };
  });
  if (!result) return Response.json({ error: "Focus session changed; refresh and try again." }, { status: 409 });

  return Response.json({
    id: result.updated.id,
    isCompleted: result.updated.isCompleted,
    session: toFocusSessionResponse(result.updated),
    ...(result.progression ? { progression: result.progression } : {}),
  });
}

async function handleDELETE(_request, { params }) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json(
      { error: "Sign in to delete focus sessions." },
      { status: 401 },
    );
  }

  const { id } = await params;
  const timeZone = await getUserTimeZone(userId);
  const result = await prisma.$transaction(async (transaction) => {
    const existing = await transaction.focusSession.findFirst({ where: { id, userId }, select: { isCompleted: true } });
    if (!existing) return { count: 0 };
    const deleted = await transaction.focusSession.deleteMany({ where: { id, userId } });
    if (deleted.count && existing.isCompleted) await refreshProgression(transaction, userId, timeZone);
    return deleted;
  });

  if (result.count === 0) {
    return Response.json({ error: "Focus session not found." }, { status: 404 });
  }

  return new Response(null, { status: 204 });
}

export const PATCH = withJsonErrorHandling(handlePATCH);
export const DELETE = withJsonErrorHandling(handleDELETE);
