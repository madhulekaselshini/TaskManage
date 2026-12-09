import { timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { prisma } from "@/lib/prisma";
import {
  configureFocusPush,
  deliverFocusSessionNotification,
  FOCUS_PUSH_MAX_ATTEMPTS,
  FOCUS_PUSH_STALE_CLAIM_MS,
} from "@/lib/focus-push";
import { withJsonErrorHandling } from "@/lib/api-route";

export const dynamic = "force-dynamic";

const batchSize = 10;

function hasValidCronAuthorization(request, cronSecret) {
  const expected = Buffer.from(`Bearer ${cronSecret}`, "utf8");
  const provided = Buffer.from(request.headers.get("authorization") ?? "", "utf8");
  return (
    expected.length === provided.length &&
    timingSafeEqual(expected, provided)
  );
}

async function handleGET(request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return Response.json({ error: "CRON_SECRET is not configured." }, { status: 500 });
  }
  if (!hasValidCronAuthorization(request, cronSecret)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const now = new Date();
  const staleClaimBefore = new Date(now.getTime() - FOCUS_PUSH_STALE_CLAIM_MS);
  const expiredRunningSessions = await prisma.focusSession.findMany({
    where: {
      status: "RUNNING",
      expectedCompletionAt: { lte: now },
    },
    orderBy: { expectedCompletionAt: "asc" },
    take: batchSize,
    select: {
      id: true,
      userId: true,
      plannedDurationMinutes: true,
      expectedCompletionAt: true,
    },
  });

  let completed = 0;
  for (const session of expiredRunningSessions) {
    const result = await prisma.focusSession.updateMany({
      where: {
        id: session.id,
        userId: session.userId,
        status: "RUNNING",
        expectedCompletionAt: { lte: now },
      },
      data: {
        status: "FINISHED",
        endedAt: session.expectedCompletionAt,
        elapsedSeconds: session.plannedDurationMinutes * 60,
        activeSegmentStartedAt: null,
      },
    });
    completed += result.count;
  }

  if (!configureFocusPush()) {
    return Response.json(
      {
        error: "Web push is not configured.",
        completed,
        sent: 0,
        failed: 0,
        retried: 0,
      },
      { status: 500 },
    );
  }

  await prisma.focusSession.updateMany({
    where: {
      status: "FINISHED",
      notificationStatus: "PROCESSING",
      notificationAttempts: { gte: FOCUS_PUSH_MAX_ATTEMPTS },
      notificationClaimedAt: { lte: staleClaimBefore },
    },
    data: {
      notificationStatus: "FAILED",
      notificationClaimedAt: null,
    },
  });

  const dueSessions = await prisma.focusSession.findMany({
    where: {
      status: "FINISHED",
      expectedCompletionAt: { lte: now },
      OR: [
        { notificationStatus: "PENDING" },
        {
          notificationStatus: "PROCESSING",
          notificationClaimedAt: { lte: staleClaimBefore },
          notificationAttempts: { lt: FOCUS_PUSH_MAX_ATTEMPTS },
        },
      ],
    },
    orderBy: { expectedCompletionAt: "asc" },
    take: batchSize,
    select: {
      id: true,
      userId: true,
      plannedDurationMinutes: true,
      notificationAttempts: true,
      notificationStatus: true,
      notificationClaimedAt: true,
    },
  });

  let sent = 0;
  let failed = 0;
  let retried = 0;

  for (const session of dueSessions) {
    const outcome = await deliverFocusSessionNotification(session, {
      now,
      staleClaimBefore,
    });
    if (outcome.status === "sent") {
      sent += 1;
    } else if (outcome.status === "retried") {
      retried += 1;
    } else if (outcome.status === "failed") {
      failed += 1;
    }
  }

  return Response.json({ completed, sent, failed, retried });
}

export const GET = withJsonErrorHandling(handleGET);
