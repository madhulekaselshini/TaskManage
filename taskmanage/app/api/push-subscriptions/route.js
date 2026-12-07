import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isValidPushSubscription } from "@/lib/task-reminders";
import { readJsonBody } from "@/lib/task-api";

async function getUserId() {
  const session = await auth();
  return typeof session?.user?.id === "string" ? session.user.id : null;
}

function getChannel(value) {
  return value === "focus" ? "focus" : value === undefined || value === "tasks" ? "tasks" : null;
}

export async function GET(request) {
  const userId = await getUserId();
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

export async function POST(request) {
  const userId = await getUserId();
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

  const existing = await prisma.pushSubscription.findUnique({
    where: { endpoint: subscription.endpoint },
    select: { userId: true },
  });
  if (existing && existing.userId !== userId) {
    return Response.json(
      { error: "This browser subscription is already linked to another account." },
      { status: 409 },
    );
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.pushSubscription.upsert({
      where: { endpoint: subscription.endpoint },
      create: {
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        userId,
        taskRemindersEnabled: channel === "tasks",
        focusNotificationsEnabled: channel === "focus",
      },
      update: {
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        ...(channel === "tasks"
          ? { taskRemindersEnabled: true }
          : { focusNotificationsEnabled: true }),
      },
    });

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
  });

  return Response.json({ success: true }, { status: 201 });
}

export async function DELETE(request) {
  const userId = await getUserId();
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

    return { retained };
  });

  return Response.json(result);
}
