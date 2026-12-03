import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isValidPushSubscription } from "@/lib/task-reminders";
import { readJsonBody } from "@/lib/task-api";

async function getUserId() {
  const session = await auth();
  return typeof session?.user?.id === "string" ? session.user.id : null;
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
  if (!isValidPushSubscription(body.data)) {
    return Response.json({ error: "The browser subscription is invalid." }, { status: 400 });
  }

  const existing = await prisma.pushSubscription.findUnique({
    where: { endpoint: body.data.endpoint },
    select: { userId: true },
  });
  if (existing && existing.userId !== userId) {
    return Response.json(
      { error: "This browser subscription is already linked to another account." },
      { status: 409 },
    );
  }

  await prisma.pushSubscription.upsert({
    where: { endpoint: body.data.endpoint },
    create: {
      endpoint: body.data.endpoint,
      p256dh: body.data.keys.p256dh,
      auth: body.data.keys.auth,
      userId,
    },
    update: {
      p256dh: body.data.keys.p256dh,
      auth: body.data.keys.auth,
    },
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
  if (
    !body.data ||
    typeof body.data !== "object" ||
    typeof body.data.endpoint !== "string" ||
    body.data.endpoint.length > 2048
  ) {
    return Response.json({ error: "Provide a valid browser subscription." }, { status: 400 });
  }

  await prisma.pushSubscription.deleteMany({
    where: { endpoint: body.data.endpoint, userId },
  });

  return new Response(null, { status: 204 });
}
