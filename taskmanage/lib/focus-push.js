import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "@/lib/prisma";
import { buildFocusCompletionNotification } from "@/lib/focus-notifications";

export const FOCUS_PUSH_MAX_ATTEMPTS = 5;
export const FOCUS_PUSH_STALE_CLAIM_MS = 10 * 60 * 1000;

export function configureFocusPush() {
  const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT;
  if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
    return false;
  }

  setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  return true;
}

export async function deliverFocusSessionNotification(
  session,
  { now = new Date(), staleClaimBefore } = {},
) {
  const staleCutoff =
    staleClaimBefore ?? new Date(now.getTime() - FOCUS_PUSH_STALE_CLAIM_MS);

  const claim = await prisma.focusSession.updateMany({
    where: {
      id: session.id,
      userId: session.userId,
      status: "FINISHED",
      expectedCompletionAt: { lte: now },
      OR: [
        { notificationStatus: "PENDING" },
        {
          notificationStatus: "PROCESSING",
          notificationClaimedAt: { lte: staleCutoff },
          notificationAttempts: { lt: FOCUS_PUSH_MAX_ATTEMPTS },
        },
      ],
    },
    data: {
      notificationStatus: "PROCESSING",
      notificationClaimedAt: now,
      notificationAttempts: { increment: 1 },
    },
  });

  if (claim.count === 0) {
    return { status: "skipped" };
  }

  const attempt = (session.notificationAttempts ?? 0) + 1;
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
    return { status: "failed" };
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
        return { delivered: true, expired: false };
      } catch (error) {
        const expired = error.statusCode === 404 || error.statusCode === 410;
        if (expired) {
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
        return { delivered: false, expired };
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
    return { status: "sent" };
  }

  const hasRetryableFailure = outcomes.some(({ expired }) => !expired);
  const shouldRetry = hasRetryableFailure && attempt < FOCUS_PUSH_MAX_ATTEMPTS;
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

  return { status: shouldRetry ? "retried" : "failed" };
}

export async function sendFocusSessionCompletionPush(session, now = new Date()) {
  if (!session || session.notificationStatus !== "PENDING") {
    return { status: "skipped" };
  }

  if (!configureFocusPush()) {
    return { status: "unconfigured" };
  }

  return deliverFocusSessionNotification(session, { now });
}
