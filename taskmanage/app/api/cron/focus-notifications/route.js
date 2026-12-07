import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "@/lib/prisma";
import { buildFocusCompletionNotification } from "@/lib/focus-notifications";

export const dynamic = "force-dynamic";

const batchSize = 10;
const maxAttempts = 5;
const staleClaimMilliseconds = 10 * 60 * 1000;

export async function GET(request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return Response.json({ error: "CRON_SECRET is not configured." }, { status: 500 });
  }
  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT;
  if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
    return Response.json({ error: "Web push is not configured." }, { status: 500 });
  }
  setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  const now = new Date();
  const staleClaimBefore = new Date(now.getTime() - staleClaimMilliseconds);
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

  await prisma.focusSession.updateMany({
    where: {
      status: "FINISHED",
      notificationStatus: "PROCESSING",
      notificationAttempts: { gte: maxAttempts },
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
          notificationAttempts: { lt: maxAttempts },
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
    const claimFilter = {
      id: session.id,
      userId: session.userId,
      status: "FINISHED",
      expectedCompletionAt: { lte: now },
      OR: [
        { notificationStatus: "PENDING" },
        {
          notificationStatus: "PROCESSING",
          notificationClaimedAt: { lte: staleClaimBefore },
          notificationAttempts: { lt: maxAttempts },
        },
      ],
    };
    const claim = await prisma.focusSession.updateMany({
      where: claimFilter,
      data: {
        notificationStatus: "PROCESSING",
        notificationClaimedAt: now,
        notificationAttempts: { increment: 1 },
      },
    });
    if (claim.count === 0) {
      continue;
    }

    const attempt = session.notificationAttempts + 1;
    const subscriptions = await prisma.pushSubscription.findMany({
      where: { userId: session.userId, focusNotificationsEnabled: true },
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    });

    if (subscriptions.length === 0) {
      await prisma.focusSession.updateMany({
        where: {
          id: session.id,
          userId: session.userId,
          notificationStatus: "PROCESSING",
        },
        data: {
          notificationStatus: "FAILED",
          notificationClaimedAt: null,
        },
      });
      failed += 1;
      continue;
    }

    const payload = JSON.stringify(buildFocusCompletionNotification(session));
    const outcomes = await Promise.all(
      subscriptions.map(async (subscription) => {
        try {
          await sendNotification(
            {
              endpoint: subscription.endpoint,
              keys: { p256dh: subscription.p256dh, auth: subscription.auth },
            },
            payload,
            { TTL: 60 * 60 * 24, urgency: "high" },
          );
          return { delivered: true };
        } catch (error) {
          if (error.statusCode === 404 || error.statusCode === 410) {
            await prisma.pushSubscription.deleteMany({
              where: { id: subscription.id, userId: session.userId },
            });
          } else {
            console.error("TaskManage focus push failed.", {
              sessionId: session.id,
              subscriptionId: subscription.id,
              statusCode: error.statusCode,
            });
          }
          return { delivered: false, expired: error.statusCode === 404 || error.statusCode === 410 };
        }
      }),
    );

    const delivered = outcomes.some(({ delivered: wasDelivered }) => wasDelivered);
    if (delivered) {
      await prisma.focusSession.updateMany({
        where: {
          id: session.id,
          userId: session.userId,
          notificationStatus: "PROCESSING",
        },
        data: {
          notificationStatus: "SENT",
          notificationSentAt: new Date(),
          notificationClaimedAt: null,
        },
      });
      sent += 1;
    } else {
      const hasRetryableFailure = outcomes.some(({ expired }) => !expired);
      const shouldRetry = hasRetryableFailure && attempt < maxAttempts;
      await prisma.focusSession.updateMany({
        where: {
          id: session.id,
          userId: session.userId,
          notificationStatus: "PROCESSING",
        },
        data: {
          notificationStatus: shouldRetry ? "PENDING" : "FAILED",
          notificationClaimedAt: null,
        },
      });
      if (shouldRetry) {
        retried += 1;
      } else {
        failed += 1;
      }
    }
  }

  return Response.json({ completed, sent, failed, retried });
}
