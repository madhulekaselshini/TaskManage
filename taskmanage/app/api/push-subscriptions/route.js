import { prisma } from "@/lib/prisma";
import { isValidPushSubscription } from "@/lib/task-reminders";
import { getTaskUserId, readJsonBody } from "@/lib/task-api";
import { withJsonErrorHandling } from "@/lib/api-route";

function getChannel(value) {
  return value === "focus" ? "focus" : value === undefined || value === "tasks" ? "tasks" : null;
}

async function handleGET(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to check notification settings." }, { status: 401 });
  }

  const endpoint = new URL(request.url).searchParams.get("endpoint");
  if (!endpoint) {
    return Response.json({
      taskRemindersEnabled: false,
      focusNotificationsEnabled: false,
    });
  }
  if (endpoint.length > 2048) {
    return Response.json({ error: "Provide a valid browser subscription." }, { status: 400 });
  }

  const subscription = await prisma.pushSubscription.findFirst({
    where: { endpoint, userId },
    select: { taskRemindersEnabled: true, focusNotificationsEnabled: true },
  });

  return Response.json({
    taskRemindersEnabled: subscription?.taskRemindersEnabled ?? false,
    focusNotificationsEnabled: subscription?.focusNotificationsEnabled ?? false,
  });
}

async function handlePOST(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to enable notifications." }, { status: 401 });
  }

  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }
  const channel = getChannel(body.data?.channel);
  const subscription = body.data?.subscription ?? body.data;
  if (!channel || !isValidPushSubscription(subscription)) {
    return Response.json({ error: "The browser subscription is invalid." }, { status: 400 });
  }

  const settings = await prisma.$transaction(async (transaction) => {
    const existing = await transaction.pushSubscription.findUnique({
      where: { endpoint: subscription.endpoint },
      select: { userId: true },
    });
    let subscriptionRecord;

    if (existing && existing.userId !== userId) {
      await transaction.focusSession.updateMany({
        where: {
          userId: existing.userId,
          status: { in: ["RUNNING", "FINISHED"] },
          notificationStatus: { in: ["PENDING", "PROCESSING"] },
        },
        data: {
          notificationStatus: "CANCELED",
          notificationClaimedAt: null,
        },
      });
      subscriptionRecord = await transaction.pushSubscription.update({
        where: { endpoint: subscription.endpoint },
        data: {
          userId,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
          taskRemindersEnabled: channel === "tasks",
          focusNotificationsEnabled: channel === "focus",
        },
        select: {
          taskRemindersEnabled: true,
          focusNotificationsEnabled: true,
        },
      });
    } else if (existing) {
      subscriptionRecord = await transaction.pushSubscription.update({
        where: { endpoint: subscription.endpoint },
        data: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
          ...(channel === "tasks"
            ? { taskRemindersEnabled: true }
            : { focusNotificationsEnabled: true }),
        },
        select: {
          taskRemindersEnabled: true,
          focusNotificationsEnabled: true,
        },
      });
    } else {
      subscriptionRecord = await transaction.pushSubscription.create({
        data: {
          endpoint: subscription.endpoint,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
          userId,
          taskRemindersEnabled: channel === "tasks",
          focusNotificationsEnabled: channel === "focus",
        },
        select: {
          taskRemindersEnabled: true,
          focusNotificationsEnabled: true,
        },
      });
    }

    if (channel === "focus") {
      await transaction.focusSession.updateMany({
        where: {
          userId,
          status: "RUNNING",
          expectedCompletionAt: { gt: new Date() },
          notificationStatus: { in: ["NOT_SCHEDULED", "CANCELED"] },
        },
        data: { notificationStatus: "PENDING" },
      });
    }

    return subscriptionRecord;
  });

  return Response.json({ success: true, ...settings }, { status: 201 });
}

async function handleDELETE(request) {
  const userId = await getTaskUserId();
  if (!userId) {
    return Response.json({ error: "Sign in to disable notifications." }, { status: 401 });
  }

  const body = await readJsonBody(request);
  if (body.error) {
    return Response.json({ error: body.error }, { status: 400 });
  }
  const channel = getChannel(body.data?.channel);
  if (!channel ||
    !body.data ||
    typeof body.data.endpoint !== "string" ||
    body.data.endpoint.length > 2048
  ) {
    return Response.json({ error: "Provide a valid browser subscription." }, { status: 400 });
  }

  const result = await prisma.$transaction(async (transaction) => {
    const channelField =
      channel === "tasks" ? "taskRemindersEnabled" : "focusNotificationsEnabled";
    await transaction.pushSubscription.updateMany({
      where: { endpoint: body.data.endpoint, userId },
      data: { [channelField]: false },
    });

    const subscription = await transaction.pushSubscription.findFirst({
      where: { endpoint: body.data.endpoint, userId },
      select: { taskRemindersEnabled: true, focusNotificationsEnabled: true },
    });
    const retained = Boolean(
      subscription?.taskRemindersEnabled || subscription?.focusNotificationsEnabled,
    );

    if (!retained) {
      await transaction.pushSubscription.deleteMany({
        where: { endpoint: body.data.endpoint, userId },
      });
    }

    if (channel === "focus") {
      const anotherEnabledSubscription =
        await transaction.pushSubscription.findFirst({
          where: { userId, focusNotificationsEnabled: true },
          select: { id: true },
        });
      if (!anotherEnabledSubscription) {
        await transaction.focusSession.updateMany({
          where: {
            userId,
            notificationStatus: "PENDING",
            status: { in: ["RUNNING", "FINISHED"] },
          },
          data: {
            notificationStatus: "CANCELED",
            notificationClaimedAt: null,
          },
        });
      }
    }

    return {
      retained,
      taskRemindersEnabled: subscription?.taskRemindersEnabled ?? false,
      focusNotificationsEnabled: subscription?.focusNotificationsEnabled ?? false,
    };
  });

  return Response.json(result);
}

export const GET = withJsonErrorHandling(handleGET);
export const POST = withJsonErrorHandling(handlePOST);
export const DELETE = withJsonErrorHandling(handleDELETE);
