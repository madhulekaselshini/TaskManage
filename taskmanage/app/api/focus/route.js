import { prisma } from "@/lib/prisma";
import {
  getElapsedFocusSeconds,
  getFocusDayRange,
  getFocusDayRangeForDate,
  getFocusSessionEndTime,
  hasFocusSessionExpired,
  validateFocusAction,
} from "@/lib/focus-tracker";
import {
  focusSessionSelection,
  toFocusSessionResponse,
  verifyFocusLinkOwnership,
} from "@/lib/focus-api";
import {
  getFocusExpectedCompletionAt,
  getFocusResumeSchedule,
} from "@/lib/focus-notifications";
import { sendFocusSessionCompletionPush } from "@/lib/focus-push";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { withJsonErrorHandling } from "@/lib/api-route";
import { refreshProgression } from "@/lib/progression";

const activeStatuses = ["RUNNING", "PAUSED"];

async function findActiveSession(userId) {
  return prisma.focusSession.findFirst({
    where: { userId, status: { in: activeStatuses } },
    orderBy: { startedAt: "desc" },
    select: focusSessionSelection,
  });
}

async function finishExpiredSession(session, now, userId) {
  if (!session || !hasFocusSessionExpired(session, now)) {
    return { activeSession: session, finishedSession: null };
  }

  const endedAt = getFocusSessionEndTime(session);
  const result = await prisma.focusSession.updateMany({
    where: { id: session.id, status: "RUNNING" },
    data: {
      endedAt,
      elapsedSeconds: session.plannedDurationMinutes * 60,
      activeSegmentStartedAt: null,
      status: "FINISHED",
    },
  });

  if (result.count === 0) {
    return {
      activeSession: await findActiveSession(userId),
      finishedSession: null,
    };
  }

  const finishedSession = {
    ...session,
    endedAt,
    elapsedSeconds: session.plannedDurationMinutes * 60,
    activeSegmentStartedAt: null,
    status: "FINISHED",
  };

  try {
    await sendFocusSessionCompletionPush(finishedSession, now);
  } catch (error) {
    console.error("TaskManage immediate focus push failed.", {
      sessionId: finishedSession.id,
      error: error instanceof Error ? error.message : "Unknown push error.",
    });
  }

  return { activeSession: null, finishedSession };
}

async function handleGET(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json(
      { error: "Sign in to use the Focus Tracker." },
      { status: 401 },
    );
  }

  const now = new Date();
  const timeZone = await getUserTimeZone(userId);
  const requestedDate = new URL(request.url).searchParams.get("date");
  const dayRange = requestedDate
    ? getFocusDayRangeForDate(requestedDate, timeZone)
    : getFocusDayRange(now, timeZone);
  if (!dayRange || dayRange.dateKey > getFocusDayRange(now, timeZone).dateKey) {
    return Response.json({ error: "Choose a valid date up to today." }, { status: 400 });
  }

  const initialActiveSession = await findActiveSession(userId);
  const { activeSession, finishedSession } = await finishExpiredSession(
    initialActiveSession,
    now,
    userId,
  );

  const [user, sessions] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { preferredFocusDurationMinutes: true },
    }),
    prisma.focusSession.findMany({
      where: {
        userId,
        OR: [
          {
            source: "TIMER",
            startedAt: { gte: dayRange.start, lt: dayRange.end },
          },
          {
            source: "MANUAL",
            manualDate: new Date(`${dayRange.dateKey}T00:00:00.000Z`),
          },
        ],
      },
      orderBy: [{ startedAt: "asc" }, { id: "asc" }],
      select: focusSessionSelection,
    }),
  ]);

  return Response.json({
    date: dayRange.dateKey,
    timeZone,
    serverNow: now.toISOString(),
    preferredFocusDurationMinutes:
      user?.preferredFocusDurationMinutes ?? null,
    activeSession: activeSession
      ? toFocusSessionResponse(activeSession)
      : null,
    justFinishedSession: finishedSession
      ? toFocusSessionResponse(finishedSession)
      : null,
    sessions: sessions.map(toFocusSessionResponse),
  });
}

async function handlePOST(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json(
      { error: "Sign in to use the Focus Tracker." },
      { status: 401 },
    );
  }

  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }

  const now = new Date();
  const timeZone = await getUserTimeZone(userId);
  const validation = validateFocusAction(body.data, timeZone, now);
  if (validation.error) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  const { action } = validation.data;

  if (action === "set-preference") {
    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        preferredFocusDurationMinutes: validation.data.durationMinutes,
      },
      select: { preferredFocusDurationMinutes: true },
    });

    return Response.json({
      preferredFocusDurationMinutes: user.preferredFocusDurationMinutes,
    });
  }

  if (action === "add-manual-block") {
    const ownership = await verifyFocusLinkOwnership(prisma, userId, {
      taskId: validation.data.taskId ?? null,
      projectId: validation.data.projectId ?? null,
    });
    if (ownership.error) {
      return Response.json({ error: ownership.error }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { preferredFocusDurationMinutes: true },
    });
    const durationMinutes =
      validation.data.durationMinutes ?? user?.preferredFocusDurationMinutes;
    if (!durationMinutes) {
      return Response.json(
        { error: "Choose your preferred focus duration before adding a manual block." },
        { status: 409 },
      );
    }

    const durationSeconds = durationMinutes * 60;
    const { session, progression } = await prisma.$transaction(async (transaction) => {
      const createdSession = await transaction.focusSession.create({
        data: {
        userId,
        startedAt: now,
        endedAt: now,
        manualDate: validation.data.manualDate,
        plannedDurationMinutes: durationMinutes,
        elapsedSeconds: durationSeconds,
        status: "FINISHED",
        source: "MANUAL",
        isCompleted: true,
        xpAwarded: durationMinutes,
        taskId: validation.data.taskId ?? null,
        projectId: validation.data.projectId ?? null,
        },
        select: focusSessionSelection,
      });
      const updatedProgression = await refreshProgression(transaction, userId, timeZone);
      return { session: createdSession, progression: updatedProgression };
    });

    return Response.json(
      { session: toFocusSessionResponse(session), progression },
      { status: 201 },
    );
  }

  if (action === "start") {
    const ownership = await verifyFocusLinkOwnership(prisma, userId, {
      taskId: validation.data.taskId ?? null,
      projectId: validation.data.projectId ?? null,
    });
    if (ownership.error) {
      return Response.json({ error: ownership.error }, { status: 400 });
    }

    const { activeSession } = await finishExpiredSession(
      await findActiveSession(userId),
      now,
      userId,
    );
    if (activeSession) {
      return Response.json(
        { error: "End your current focus session before starting another." },
        { status: 409 },
      );
    }

    const session = await prisma.$transaction(async (transaction) => {
      await transaction.user.update({
        where: { id: userId },
        data: {
          preferredFocusDurationMinutes: validation.data.durationMinutes,
        },
      });

      const active = await transaction.focusSession.findFirst({
        where: { userId, status: { in: activeStatuses } },
        select: { id: true },
      });
      if (active) {
        return null;
      }

      const hasFocusNotifications = await transaction.pushSubscription.findFirst({
        where: { userId, focusNotificationsEnabled: true },
        select: { id: true },
      });

      return transaction.focusSession.create({
        data: {
          userId,
          startedAt: now,
          activeSegmentStartedAt: now,
          plannedDurationMinutes: validation.data.durationMinutes,
          expectedCompletionAt: getFocusExpectedCompletionAt(
            now,
            validation.data.durationMinutes,
          ),
          notificationStatus: hasFocusNotifications ? "PENDING" : "NOT_SCHEDULED",
          taskId: validation.data.taskId ?? null,
          projectId: validation.data.projectId ?? null,
        },
        select: focusSessionSelection,
      });
    });

    if (!session) {
      return Response.json(
        { error: "End your current focus session before starting another." },
        { status: 409 },
      );
    }

    return Response.json(
      {
        session: toFocusSessionResponse(session),
        serverNow: now.toISOString(),
      },
      { status: 201 },
    );
  }

  const currentSession = await findActiveSession(userId);
  if (
    action === "end" &&
    currentSession &&
    hasFocusSessionExpired(currentSession, now)
  ) {
    const { finishedSession } = await finishExpiredSession(
      currentSession,
      now,
      userId,
    );
    return Response.json({
      ended: true,
      session: finishedSession ? toFocusSessionResponse(finishedSession) : null,
      serverNow: now.toISOString(),
    });
  }

  const { activeSession: session } = await finishExpiredSession(
    currentSession,
    now,
    userId,
  );
  if (!session) {
    return Response.json(
      { error: "There is no active focus session." },
      { status: 409 },
    );
  }

  if (action === "pause") {
    if (session.status !== "RUNNING") {
      return Response.json(
        { error: "The focus session is already paused." },
        { status: 409 },
      );
    }

    const updatedSession = await prisma.$transaction(async (transaction) => {
      const result = await transaction.focusSession.updateMany({
        where: { id: session.id, status: "RUNNING" },
        data: {
          status: "PAUSED",
          elapsedSeconds: getElapsedFocusSeconds(session, now),
          activeSegmentStartedAt: null,
          expectedCompletionAt: null,
          notificationStatus: "CANCELED",
        },
      });
      if (result.count === 0) {
        return null;
      }
      return transaction.focusSession.findUnique({
        where: { id: session.id },
        select: focusSessionSelection,
      });
    });
    if (!updatedSession) {
      return Response.json(
        { error: "The focus session changed before it could be paused." },
        { status: 409 },
      );
    }

    return Response.json({
      session: toFocusSessionResponse(updatedSession),
      serverNow: now.toISOString(),
    });
  }

  if (action === "resume") {
    if (session.status !== "PAUSED") {
      return Response.json(
        { error: "Only a paused focus session can be resumed." },
        { status: 409 },
      );
    }

    const updatedSession = await prisma.$transaction(async (transaction) => {
      const hasFocusNotifications =
        await transaction.pushSubscription.findFirst({
          where: { userId, focusNotificationsEnabled: true },
          select: { id: true },
        });

      const result = await transaction.focusSession.updateMany({
        where: { id: session.id, status: "PAUSED" },
        data: {
          status: "RUNNING",
          activeSegmentStartedAt: now,
          ...getFocusResumeSchedule(session, now, Boolean(hasFocusNotifications)),
        },
      });
      if (result.count === 0) {
        return null;
      }
      return transaction.focusSession.findUnique({
        where: { id: session.id },
        select: focusSessionSelection,
      });
    });
    if (!updatedSession) {
      return Response.json(
        { error: "The focus session changed before it could be resumed." },
        { status: 409 },
      );
    }

    return Response.json({
      session: toFocusSessionResponse(updatedSession),
      serverNow: now.toISOString(),
    });
  }

  const elapsedSeconds = getElapsedFocusSeconds(session, now);
  const endedAt =
    elapsedSeconds >= session.plannedDurationMinutes * 60
      ? getFocusSessionEndTime(session)
      : now;
  const updatedSession = await prisma.$transaction(async (transaction) => {
    const result = await transaction.focusSession.updateMany({
      where: { id: session.id, status: session.status },
      data: {
        status: "FINISHED",
        endedAt,
        elapsedSeconds,
        activeSegmentStartedAt: null,
        expectedCompletionAt: null,
        notificationStatus: "CANCELED",
      },
    });
    if (result.count === 0) {
      return null;
    }
    return transaction.focusSession.findUnique({
      where: { id: session.id },
      select: focusSessionSelection,
    });
  });
  if (!updatedSession) {
    return Response.json(
      { error: "The focus session changed before it could be ended." },
      { status: 409 },
    );
  }

  return Response.json({
    ended: false,
    session: toFocusSessionResponse(updatedSession),
    serverNow: now.toISOString(),
  });
}

export const GET = withJsonErrorHandling(handleGET);
export const POST = withJsonErrorHandling(handlePOST);
